import { cost, draw, pool, remaining } from './economy';
import { ios, shop } from './shop';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { restore, sessionKey, snapshot } from './session';
import './style.css';
import { THEMES, byTheme, difficulty, dailyNumber, tokyoDate, type Puzzle, type ThemeId } from './data';
import { LOGIN_REWARDS, loadSave, persist, claimLogin, loginStatus, completed, type Save } from './store';
import {
  newGame,
  drawLine,
  eraseLine,
  tapMark,
  undo,
  useHint,
  totalLines,
  requiredLines,
  finalScore,
  stars,
  hasLine,
  edgeKey,
  type Game,
  type Edge,
  type Move
} from './logic';
import {
  boardMarkup,
  boardSize,
  boardPoint,
  closestVertex,
  nearVertex,
  nextVertex,
  edgeBetween,
  movedEnough,
  nearestEdge,
  actorBadge,
  vertexCoord,
  type Vertex
} from './board';
import { sound, vibrate } from './audio';
import { rarity, playVariants, missions, recordMastery, UNLOCKS, isEarned, unlockText, variantName } from './cosmetics';

type Tab = 'home' | 'stages' | 'themes' | 'wardrobe' | 'records';

let puzzles: Puzzle[] = [];
let save: Save;
let tab: Tab = 'home';
let game: Game | null = null;
let overlay: 'none' | 'clear' | 'over' | 'login' | 'help' = 'none';
let hint: Edge | null = null;
let toastTimer = 0;
let completionReward = 0;
let activeHead: Vertex | null = null;
let lastHead: Vertex | null = null;
let wrongEdge: Edge | null = null;
let clearTimer = 0;
let wrongTimer = 0;
let clearFirst = false;
let clearBest = false;
let unlockedOutfits: number[] = [];
let currentTheme = THEMES[0];

const app = document.querySelector<HTMLDivElement>('#app')!;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (s: number) => `${pad(Math.floor(Math.max(0, s) / 60))}:${pad(Math.max(0, s) % 60)}`;
const unlocked = (n: number) => n >= 1 && n <= puzzles.length && (n % 20 === 1 || !!save.records[n - 1]);
const nextStage = () => {
  for (let n = 1; n <= puzzles.length; n++) if (unlocked(n) && !save.records[n]) return n;
  return puzzles.length || 1;
};
const activeVariant = () => save.outfits[save.theme] || 0;

function clearTimers() {
  window.clearTimeout(clearTimer);
  window.clearTimeout(wrongTimer);
}

function nextOutfitGoal() {
  for (const v of playVariants) {
    if (!isEarned(save, save.theme, v)) {
      return `「${variantName(currentTheme, v)}」${unlockText(save, save.theme, v)}`;
    }
  }
  return 'この世界のプレイ報酬をコンプリート！';
}

let pass=false, price='', busy=false;
let opened='';
const left=(id:ThemeId)=>remaining(save,id,pass);
function shopCard() {
  if(!ios || save.legacyThemes) return '';
  const count=THEMES.filter(t=>left(t.id)>0).length;
  if(pass) return '<p class="subcopy">全テーマパス · 購入済み</p>';
  if(!count) return '';
  return `<section class="capsule"><b>全テーマパス</b><p>残り${count}テーマをすぐに解放。プレイでもすべて解放できます。衣装・コインは含みません。</p>
    ${price ? `<button class="primary wide" data-action="purchase" ${busy?'disabled':''}>買い切り · ${esc(price)}</button>` : '<small>現在、価格を取得できません</small>'}
    <button class="text-link" data-action="restore" ${busy?'disabled':''}>購入を復元</button></section>`;
}
async function syncShop(action:'state'|'purchase'|'restore'='state') {
  if(!ios || busy) return;
  busy=true;
  document.querySelectorAll<HTMLButtonElement>('[data-action="purchase"],[data-action="restore"]').forEach(b=>b.disabled=true);
  try {
    const result=action==='state'?await shop.state({catalog:true}):await shop[action]();
    pass=result.unlocked;
    if(action==='state') price=result.price || '';
    if(!pass && left(save.theme) && !game) {
      save.theme=THEMES[0].id;currentTheme=THEMES[0];persist(save);
    }
    if(action!=='state' && result.status!=='cancelled') toast(pass?'全テーマを解放しました':result.status==='pending'?'承認待ちです':'復元できる購入はありません');
  } catch { if(action!=='state') toast('ストアに接続できません。もう一度お試しください'); }
  finally { busy=false; if(!game && overlay==='none' && (tab==='themes'||tab==='wardrobe'||tab==='home')) render(); }
}
function gacha() {
  const items=pool(save,pass),free=!save.drawDate || save.drawDate<tokyoDate();
  const available=items.length && (free||save.coins>=cost);
  return `<section class="capsule"><span class="eyebrow">ARCADE CAPSULE</span>
    <h2>きせかえガチャ</h2><p>各テーマのコイン衣装2着が対象。未所持から均等抽選。</p>
    ${items.length?`<details><summary>対象と確率 · 残り${items.length}種類</summary><p>各 1/${items.length}（約${(100/items.length).toFixed(2)}%）</p>${items.map(({t,v})=>`<span class="prize">${actorBadge(t,v)}${t.name} · ${variantName(t,v)}</span>`).join('')}</details>`:''}
    <button class="primary wide" data-action="draw" ${available?'':'disabled'}>${!items.length?'対象の衣装をコンプリート':free?'今日の無料ガチャ':available?'1回引く · ✦ '+cost:'あと ✦ '+(cost-save.coins)+' 必要'}</button>
    <small>毎日0時（日本時間）に無料分が復活 · コインはプレイ報酬のみ</small></section>`;
}
function setTheme(id: ThemeId) {
  if(left(id)){ toast(`あと${left(id)}問クリアで解放`);return; }
  save.theme = id;
  currentTheme = byTheme(id);
  persist(save);
  sound(save, currentTheme, 'button');
  render();
}

function toast(message: string) {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el?.classList.remove('show'), 2300);
}

function header(right = '') {
  return `<header class="top"><div class="brand"><span class="brand-icon">${actorBadge(currentTheme, activeVariant())}</span><span><b>ループアーケード</b><small>ひとふで、100問。</small></span></div><div class="top-right">${right || `<span class="currency" aria-label="コイン">✦ ${save.coins}</span>`}</div></header>`;
}

function nav() {
  const items: [Tab, string, string][] = [
    ['home', '◉', 'あそぶ'],
    ['themes', '▦', 'テーマ'],
    ['wardrobe', '◇', 'きせかえ'],
    ['records', '▥', '記録']
  ];
  return `<nav class="bottom" aria-label="メインメニュー">${items
    .map(
      ([id, icon, label]) =>
        `<button type="button" data-tab="${id}" class="nav-btn ${tab === id || (tab === 'stages' && id === 'home') ? 'active' : ''}" aria-current="${tab === id ? 'page' : 'false'}"><span class="nav-icon">${icon}</span><span>${label}</span></button>`
    )
    .join('')}</nav>`;
}

function readSession() {
  try { return restore(localStorage.getItem(sessionKey), puzzles); } catch { return null; }
}
let pausedAt = 0;
function checkpoint() {
  if (!game) return;
  try {
    const raw = snapshot(game,lastHead,hint,pausedAt || Date.now());
    if (raw) localStorage.setItem(sessionKey,raw);
    else localStorage.removeItem(sessionKey);
  } catch { toast('途中経過を保存できませんでした'); }
}
function activity(active:boolean) {
  if (!game || game.over) return;
  if (!active && !pausedAt) {
    pausedAt = Date.now();
    activeHead = null;
    checkpoint();
  } else if (active && pausedAt && !document.hidden) {
    game.started += Math.max(0, Date.now()-pausedAt);
    pausedAt = 0;
    render();
  }
}
document.addEventListener('visibilitychange',()=>activity(!document.hidden));
window.addEventListener('pagehide',()=>activity(false));
window.addEventListener('pageshow',()=>activity(true));
if (Capacitor.isNativePlatform()) void App.addListener('appStateChange',({isActive})=>activity(isActive));

function hero() {
  const resume = readSession();
  const n = resume?.game.puzzle.number ?? nextStage();
  const p = puzzles[n - 1];
  return `<section class="hero"><img src="${import.meta.env.BASE_URL}retro/${currentTheme.image}.png" alt=""/><div class="hero-shade"></div><div class="hero-copy"><span class="eyebrow">NOW PLAYING · ${difficulty[p.level]}</span><h1>${esc(currentTheme.name)}</h1><p>${esc(currentTheme.tag)}</p><button type="button" class="primary" data-action="continue">${resume?'途中から再開':completed(save)?'つづきから':'はじめる'} <span>STAGE ${pad(n)} →</span></button></div></section>`;
}

function home() {
  const status = loginStatus(save);
  const today = tokyoDate();
  const done = save.dailyDone[today];
  const daily = dailyNumber(today);
  const count = completed(save);
  const lights = Array.from({ length: 10 }, (_, i) => `<i class="${count > i * 10 ? 'lit' : ''}"></i>`).join('');
  return `${header()}<div class="content">${hero()}
    <section class="arcade-dashboard" aria-label="進行とヒント">
      <button type="button" class="progress-cabinet" data-tab="stages" aria-label="${count}問クリア。ステージを選ぶ"><span class="cabinet-head">STAGE MAP <b>→</b></span><span class="cabinet-track">${lights}</span><span class="cabinet-foot"><strong>${count}<small>/100</small></strong><span>問クリア<br>ステージを選ぶ</span></span></button>
      <div class="ticket-cabinet" aria-label="ヒント ${save.hintTokens}枚"><span class="cabinet-head">HINT PASS</span><span class="ticket-stack" aria-hidden="true">${Array.from({ length: Math.min(3, Math.max(1, save.hintTokens)) }, (_, i) => `<i class="ticket-art ${save.hintTokens ? '' : 'empty'}" style="--ticket:${i}">✧</i>`).join('')}</span><span class="ticket-caption"><b>${save.hintTokens}</b> 枚のヒント</span></div>
    </section>
    ${(!save.drawDate || save.drawDate<today) && pool(save,pass).length?'<button class="free-draw" data-tab="wardrobe">きせかえガチャ · 本日1回無料 →</button>':''}
    <section class="section-head"><h2>今日のプレイ</h2><span>${today.replaceAll('-', '.')}</span></section><button type="button" class="daily card" data-action="daily"><span class="daily-icon">◎</span><span><b>今日の1問 <em>STAGE ${pad(daily)}</em></b><small>${done ? 'クリア済み · 何度でも挑戦' : '今日だけ全員同じ問題 · クリアで +50 ✦'}</small></span><span class="chevron">→</span></button><button type="button" class="login card ${status.canClaim ? 'claimable' : ''}" data-action="login"><span class="daily-icon">✦</span><span><b>ログインボーナス <em>${status.canClaim ? `${status.day}日目` : '受け取り済み'}</em></b><small>${status.canClaim ? '今日の報酬を受け取る' : '明日また受け取れます'}</small></span><span class="chevron">${status.canClaim ? '受け取る' : '✓'}</span></button><section class="section-head"><h2>10のレトロ世界</h2><button type="button" class="text-link" data-tab="themes">すべて見る →</button></section><div class="theme-peek">${THEMES.slice(0, 3)
      .map(t => `<button type="button" data-theme="${t.id}" class="peek"><img src="${import.meta.env.BASE_URL}retro/${t.image}.png" alt=""/><b>${esc(t.name)}</b></button>`)
      .join('')}</div></div>${nav()}`;
}

function stages() {
  return `${header()}<div class="content"><div class="page-title"><button type="button" class="back" data-tab="home" aria-label="戻る">‹</button><div><span class="eyebrow">100 STAGES · SHARED BY ALL THEMES</span><h1>ステージ</h1></div></div><p class="subcopy">どのテーマでも同じ100問。クリア記録も共通です。</p>${difficulty
    .map(
      (d, level) =>
        `<section class="stage-group"><div class="section-head"><h2>${d}</h2><span>${Array.from({ length: 20 }, (_, i) => save.records[level * 20 + i + 1]).filter(Boolean).length}/20</span></div><div class="stage-grid">${Array.from(
          { length: 20 },
          (_, i) => {
            const n = level * 20 + i + 1;
            const record = save.records[n];
            const open = unlocked(n);
            return `<button type="button" class="stage ${record ? 'done' : ''} ${!open ? 'locked' : ''}" data-stage="${n}" ${open ? '' : 'disabled aria-label="前の問題をクリアすると解放"'}><b>${pad(n)}</b><small>${record ? '★'.repeat(record.stars) : open ? 'あそぶ' : '•'}</small></button>`;
          }
        ).join('')}</div></section>`
    )
    .join('')}</div>${nav()}`;
}

function themes() {
  return `${header()}<div class="content"><div class="page-title"><div><span class="eyebrow">TEN WORLDS · ONE HUNDRED PUZZLES</span><h1>テーマ</h1></div></div><p class="subcopy">異なる問題をクリアして解放。全テーマで進行は共通です。</p>${shopCard()}<div class="theme-list">${THEMES.map(
    (t, i) =>
      `<button type="button" class="theme-card ${left(t.id)?'sealed':''} ${save.theme === t.id ? 'selected' : ''}" data-theme="${t.id}"><img src="${import.meta.env.BASE_URL}retro/${t.image}.png" alt="" loading="lazy"/><span class="theme-info"><small>WORLD ${pad(i + 1)}</small><b>${esc(t.name)}</b><span>${esc(t.tag)}</span><span class="actor-label">${actorBadge(t, save.outfits[t.id] || 0)} ${esc(t.actor)}</span></span><span class="theme-select">${left(t.id)?'あと'+left(t.id)+'問':save.theme === t.id ? '選択中' : '選ぶ'}</span></button>`
  ).join('')}</div></div>${nav()}`;
}

function outfitMissions() {
  const rows = playVariants.filter(v => !isEarned(save, save.theme, v)).map(v => {
    const goals = missions(save, save.theme, v);
    const stage = goals.flatMap(m => m.pending).find(unlocked);
    return `<button type="button" class="mission" id="mission-${v}" data-stage="${stage}">
      <span><b>${rarity[v]} · ${esc(variantName(currentTheme, v))}</b>
      ${goals.map(m => `<small>${m.label}　${m.done}/${m.count}問 ${m.done === m.count ? '✓' : ''}</small>`).join('')}</span>
      <strong>#${pad(stage!)} に挑戦 ›</strong></button>`;
  });
  return rows.length ? `<section class="missions"><h2>衣装チャレンジ</h2>
    <p>このテーマで別々の問題に挑戦。クリアした問題だけが対象です。レア度は N → R → SR → SSR → UR。</p>
    ${rows.join('')}<p>★2以上：ミス1回まで<br>★3：ノーミス・ヒントなし</p></section>`
    : '<p class="wardrobe-note">このテーマの衣装チャレンジをすべて達成！</p>';
}

function wardrobe() {
  const wins = save.themeWins[save.theme] || 0;
  const perfect = save.themePerfects[save.theme] || 0;
  return `${header()}<div class="content"><div class="page-title"><div><span class="eyebrow">100 LOOKS · 10 WORLDS</span><h1>きせかえ</h1></div></div><p class="subcopy">相棒と線と×の姿が変わります。</p>${gacha()}
  <div class="wardrobe-preview"><div class="preview-glow">${actorBadge(currentTheme, activeVariant())}</div><span>${esc(variantName(currentTheme, activeVariant()))}</span><small>${esc(currentTheme.name)} · ${esc(currentTheme.actor)}</small></div>
  <div class="wardrobe-milestones"><span>この世界で <b>${wins} 回クリア</b></span><span><b>${perfect} 回★3</b></span></div>
  <div class="section-head"><h2>${esc(currentTheme.name)} · ${UNLOCKS.filter((_,v) => isEarned(save, save.theme, v)).length}/10着</h2><button type="button" class="text-link" data-tab="themes">テーマ変更 →</button></div>
  <div class="outfit-grid">${UNLOCKS.map((_, variant) => {
    const owned = isEarned(save, save.theme, variant);
    const selected = activeVariant() === variant;
    return `<button type="button" data-rank="${rarity[variant]}" class="outfit ${selected ? 'selected' : ''} ${!owned ? 'unowned' : ''}" data-outfit="${variant}" aria-label="${rarity[variant]} ${esc(variantName(currentTheme, variant))}、${selected ? '使用中' : unlockText(save, save.theme, variant)}"><span class="outfit-actor">${actorBadge(currentTheme, variant)}</span><b>${esc(variantName(currentTheme, variant))}</b><small>${selected ? '使用中' : owned ? '選ぶ' : unlockText(save, save.theme, variant)}</small><i aria-hidden="true" class="grade-pips">${"◆".repeat(["N","R","SR","SSR","UR"].indexOf(rarity[variant])+1)}</i><i class="outfit-type">${rarity[variant]}</i></button>`;
  }).join('')}</div>
  ${outfitMissions()}</div>${nav()}`;
}

function records() {
  const total = completed(save);
  const perfect = Object.values(save.records).filter(r => r.stars === 3).length;
  return `${header()}<div class="content"><div class="page-title"><div><span class="eyebrow">YOUR ARCADE RECORD</span><h1>記録</h1></div></div><div class="records-hero"><span class="eyebrow">TOTAL CLEAR</span><strong>${total}<small> / 100</small></strong><div class="progress"><span style="width:${total}%"></span></div><p>★ 3つのクリア ${perfect}問</p></div><div class="section-head"><h2>難易度ごとの記録</h2></div>${difficulty
    .map((d, i) => {
      const count = Array.from({ length: 20 }, (_, k) => save.records[i * 20 + k + 1]).filter(Boolean).length;
      return `<div class="record-row"><span>${d}</span><div class="mini-progress"><span style="width:${count * 5}%"></span></div><b>${count}/20</b></div>`;
    })
    .join('')}<div class="settings"><h2>設定</h2><button type="button" data-action="sound">サウンド <b>${save.sound ? 'オン' : 'オフ'}</b></button><button type="button" data-action="motion">動きの軽減 <b>${save.reduceMotion ? 'オン' : 'オフ'}</b></button><button type="button" data-action="help">あそびかた <b>→</b></button><a href="./support.html">サポート・お問い合わせ <b>→</b></a><a href="./privacy.html">プライバシーポリシー <b>→</b></a></div></div>${nav()}`;
}

function play() {
  const g = game!;
  const n = g.puzzle.number;
  return `<div class="play-screen"><div class="play-atmosphere" style="background-image:linear-gradient(180deg,transparent,#07101c),url('${import.meta.env.BASE_URL}retro/${currentTheme.image}.png')"></div><header class="play-top"><button type="button" class="back" data-action="leave" aria-label="メニューに戻る">‹</button><div><small>${g.dailyDate ? '今日の1問' : difficulty[g.puzzle.level]}</small><b>STAGE ${pad(n)}</b></div><button type="button" class="icon-button" data-action="help" aria-label="あそびかた">?</button></header><div class="play-body"><div class="play-status"><span class="hearts" id="hearts" aria-label="残りライフ ${g.lives}">${'♥'.repeat(g.lives)}<span>${'♥'.repeat(3 - g.lives)}</span></span><span class="play-clock" id="clock">${fmt(g.over ? g.elapsed : Math.floor((Date.now() - g.started) / 1000))}</span><span class="score" id="score">${g.score.toLocaleString()} PTS</span></div><div class="combo-hud ${g.combo >= 3 ? 'on' : ''}" id="combo-hud" aria-live="polite">${g.combo >= 3 ? `${g.combo} COMBO · ${g.combo >= 10 ? 'FEVER' : 'いい流れ！'}` : ''}</div><div class="board-frame" data-rank="${rarity[activeVariant()]}"><svg id="puzzle-board" viewBox="0 0 ${boardSize(g)} ${boardSize(g)}" role="img" aria-label="頂点から頂点へなぞって輪を完成させるパズル盤面">${boardMarkup(g, currentTheme, activeVariant(), hint, activeHead ?? lastHead, wrongEdge)}</svg></div><div class="play-progress"><span id="progress-label">${totalLines(g)} / ${requiredLines(g.puzzle)} 本</span><div><span id="progress-bar" style="width:${(totalLines(g) / requiredLines(g.puzzle)) * 100}%"></span></div></div><p class="play-instruction">点から点へなぞる · 来た道を戻すと消える · タップで×</p><div class="play-actions"><button type="button" data-action="undo">↶ <span>もどす</span></button><button type="button" data-action="hint">✧ <span id="hint-label">ヒント ${save.hintTokens}</span></button><button type="button" data-action="retry">⟳ <span>やり直す</span></button></div></div></div>${overlay === 'help' ? popup() : overlayMarkup()}`;
}

function overlayMarkup() {
  if (!game || overlay === 'none') return '';
  const g = game;
  const n = g.puzzle.number;
  if (overlay === 'clear') {
    const score = finalScore(g);
    const rating = stars(g);
    const next = n === 100 ? (completed(save)===100?'全100問クリア！':'最終ステージクリア！') : `次は STAGE ${pad(n + 1)}`;
    return `<div class="modal-backdrop result-backdrop"><section class="result result-expanded" role="dialog" aria-modal="true" aria-label="ステージクリア">
      <span class="eyebrow">STAGE ${pad(n)} · ${difficulty[g.puzzle.level]}</span><div class="result-actor">${actorBadge(currentTheme, activeVariant())}</div>
      <h1>${clearFirst ? '初クリア！' : 'クリア！'}</h1><div class="stars" aria-label="★${rating}つ">${Array.from({ length: 3 }, (_, i) => `<span class="result-star ${i < rating ? 'earned' : ''}" style="--order:${i}">${i < rating ? '★' : '☆'}</span>`).join('')}</div>
      <div class="score-reveal"><small>${clearBest ? 'NEW BEST · ' : 'FINISH SCORE'}</small><strong>${score.toLocaleString()}</strong><span>PTS</span></div>
      <div class="result-detail"><span><small>タイム</small><b>${fmt(g.elapsed)}</b></span><span><small>最大コンボ</small><b>${g.maxCombo} 本</b></span><span><small>ミス</small><b>${g.mistakes} 回</b></span><span><small>ヒント</small><b>${g.hintsUsed} 回</b></span></div>
      <div class="reward-card"><span class="reward-gem">✦</span><span><b>クリア報酬 +${completionReward}</b><small>${clearFirst ? '初クリアボーナスを獲得' : '再挑戦の報酬を獲得'}</small></span></div>
      ${opened ? `<button class="free-draw" data-tab="themes">新テーマ「${opened}」解放 →</button>` : ''}
      ${unlockedOutfits.length ? `<div class="unlock-card"><span>✧ 新しい姿を解放！</span><b>${unlockedOutfits.map(v => rarity[v] + ' ' + esc(variantName(currentTheme, v))).join('・')}</b><button type="button" data-tab="wardrobe">きせかえを見る →</button></div>` : `<p class="next-milestone">${next} · ${esc(nextOutfitGoal())}</p>`}
      <button type="button" class="primary wide" data-action="next">${n === 100 ? 'メニューへ' : '次のステージへ →'}</button><div class="result-links"><button type="button" data-action="share">結果をシェア</button><button type="button" data-action="leave">メニューへ</button></div>
    </section></div>`;
  }
  if (overlay === 'over') {
    return `<div class="modal-backdrop"><section class="result" role="dialog" aria-modal="true"><span class="eyebrow">STAGE ${pad(n)}</span><div class="over-icon">♡</div><h1>もう一回！</h1><p>ここまで ${totalLines(g)} / ${requiredLines(g.puzzle)} 本。次はきっと完成できる。</p><button type="button" class="primary wide" data-action="retry">同じ問題に挑戦 →</button><button type="button" class="quiet" data-action="leave">メニューへ</button></section></div>`;
  }
  return '';
}

function formatRewardLabel(coins: number, hints: number): string {
  const parts: string[] = [];
  if (coins > 0) parts.push(`✦ ${coins}`);
  if (hints > 0) parts.push(`ヒント ×${hints}`);
  return parts.join('<br>');
}

function popup() {
  const status = loginStatus(save);
  if (overlay === 'login') {
    return `<div class="modal-backdrop" data-dismiss="modal"><section class="popup" role="dialog" aria-modal="true" aria-label="ログインボーナス"><button type="button" class="close" data-action="close" aria-label="閉じる">×</button><span class="eyebrow">DAILY LOGIN</span><h1>ログインボーナス</h1><p>毎日遊んでコインとヒントを受け取ろう。</p><div class="bonus-grid">${LOGIN_REWARDS.map(
      reward =>
        `<div class="bonus ${reward.day === status.day ? 'today' : ''}"><small>${reward.day}日目</small><b>${formatRewardLabel(reward.coins, reward.hints)}</b></div>`
    ).join('')}</div><button type="button" class="primary wide" data-action="claim" ${status.canClaim ? '' : 'disabled'}>${status.canClaim ? '今日の報酬を受け取る' : '今日は受け取り済み'}</button></section></div>`;
  }
  if (overlay === 'help') {
    return `<div class="modal-backdrop" data-dismiss="modal"><section class="popup" role="dialog" aria-modal="true" aria-label="あそびかた"><button type="button" class="close" data-action="close" aria-label="閉じる">×</button><span class="eyebrow">HOW TO PLAY</span><h1>あそびかた</h1><div class="how"><p><b>1</b><span>数字は、マスの周りに通る線の本数です。</span></p><p><b>2</b><span>辺をなぞって、ひとつの輪を完成させよう。</span></p><p><b>3</b><span>タップすると×。薄い×は自動のメモです。</span></p><p><b>♥</b><span>線は1本ごとに判定。間違えるとハートが1つ減ります。</span></p></div><button type="button" class="primary wide" data-action="close">わかった</button></section></div>`;
  }
  return '';
}

function render() {
  if(!game && left(save.theme)) { save.theme=THEMES[0].id;currentTheme=THEMES[0];persist(save); }
  document.documentElement.style.setProperty('--accent', currentTheme.primary);
  document.documentElement.style.setProperty('--secondary', currentTheme.secondary);
  document.documentElement.style.setProperty('--theme-bg', currentTheme.background);
  document.body.classList.toggle('reduce-motion', save.reduceMotion);
  app.innerHTML = game
    ? play()
    : `<div class="app-shell">${tab === 'home' ? home() : tab === 'stages' ? stages() : tab === 'themes' ? themes() : tab === 'wardrobe' ? wardrobe() : records()}</div>${popup()}`;
  if (game) bindBoard();
}

function start(n: number, dailyDate?: string, challenge = false) {
  const p = puzzles[n - 1];
  if (!p) return;
  if (!dailyDate && !challenge && !unlocked(n)) {
    toast('前の問題をクリアすると遊べます');
    return;
  }
  clearTimers();
  pausedAt=0;
  game = newGame(p, dailyDate, challenge);
  hint = null;
  wrongEdge = null;
  activeHead = null;
  lastHead = null;
  overlay = 'none';
  save.tutorialDone = true;
  persist(save);
  checkpoint();
  window.scrollTo(0,0);
  history.replaceState(null, '', location.pathname);
  render();
}

function refreshBoard() {
  if (!game) return;
  const svg = document.querySelector<SVGSVGElement>('#puzzle-board');
  if (svg) svg.innerHTML = boardMarkup(game, currentTheme, activeVariant(), hint, activeHead ?? lastHead, wrongEdge);
  const hearts = document.querySelector('#hearts');
  const score = document.querySelector('#score');
  const label = document.querySelector('#progress-label');
  const bar = document.querySelector<HTMLElement>('#progress-bar');
  const combo = document.querySelector<HTMLElement>('#combo-hud');
  const frame = document.querySelector<HTMLElement>('.board-frame');
  const hintLabel = document.querySelector<HTMLElement>('#hint-label');
  if (hearts) {
    hearts.innerHTML = '♥'.repeat(game.lives) + `<span>${'♥'.repeat(3 - game.lives)}</span>`;
    hearts.setAttribute('aria-label', `残りライフ ${game.lives}`);
  }
  if (score) score.textContent = `${game.score.toLocaleString()} PTS`;
  if (label) label.textContent = `${totalLines(game)} / ${requiredLines(game.puzzle)} 本`;
  if (bar) bar.style.width = `${(totalLines(game) / requiredLines(game.puzzle)) * 100}%`;
  if (combo) {
    combo.textContent = game.combo >= 3 ? `${game.combo} COMBO · ${game.combo >= 10 ? 'FEVER' : 'いい流れ！'}` : '';
    combo.classList.toggle('on', game.combo >= 3);
  }
  if (hintLabel) hintLabel.textContent = `ヒント ${save.hintTokens}`;
  frame?.classList.toggle('fever', game.combo >= 10);
}

function flashWrong(g: Game, e: Edge) {
  wrongEdge = e;
  refreshBoard();
  const screen = document.querySelector<HTMLElement>('.play-screen');
  const frame = document.querySelector<HTMLElement>('.board-frame');
  screen?.classList.remove('mistake-flash');
  frame?.classList.remove('mistake-shake');
  void screen?.offsetWidth;
  screen?.classList.add('mistake-flash');
  frame?.classList.add('mistake-shake');
  screen?.querySelector('.mistake-callout')?.remove();
  const callout = document.createElement('div');
  callout.className = 'mistake-callout';
  callout.setAttribute('role', 'alert');
  callout.innerHTML = `<strong>ちがう線！</strong><span>♥ −1 · 残り ${g.lives}</span>`;
  screen?.append(callout);
  window.clearTimeout(wrongTimer);
  wrongTimer = window.setTimeout(() => {
    if (game !== g) return;
    wrongEdge = null;
    screen?.classList.remove('mistake-flash');
    frame?.classList.remove('mistake-shake');
    callout.remove();
    if (g.over && !g.won) {
      overlay = 'over';
      render();
    } else {
      refreshBoard();
    }
  }, save.reduceMotion ? 450 : 750);
}

function applyEdge(e: Edge): Move | null {
  if (!game) return null;
  hint = null;
  const g = game;
  const result = drawLine(g, e);
  if (result.kind === 'skip') return result;
  if (result.kind === 'wrong' || result.kind === 'gameover') {
    sound(save, currentTheme, 'bad');
    vibrate([60, 40, 100]);
    flashWrong(g, e);
  } else {
    sound(save, currentTheme, result.kind === 'clear' ? 'clear' : 'line', g.combo);
    vibrate(g.combo >= 10 ? [10, 18, 10] : 12);
    refreshBoard();
  }
  if (g.over) checkpoint();
  if (result.kind === 'clear') finishGame();
  return result;
}

function finishGame() {
  if (!game) return;
  const g = game;
  const n = g.puzzle.number;
  const score = finalScore(g);
  const star = stars(g);
  const previous = save.records[n];
  const locked = THEMES.filter(t=>left(t.id));
  clearFirst = !previous;
  clearBest = !previous || score > previous.bestScore;
  const earnedBefore = playVariants.map(v => isEarned(save, save.theme, v));
  save.records[n] = {
    stars: Math.max(star, previous?.stars || 0),
    bestTime: previous?.bestTime ? Math.min(g.elapsed, previous.bestTime) : g.elapsed,
    bestScore: Math.max(score, previous?.bestScore || 0)
  };
  opened=locked.find(t=>!left(t.id))?.name || '';
  recordMastery(save, save.theme, n, star, g.maxCombo, g.hintsUsed);
  save.themeWins[save.theme] = (save.themeWins[save.theme] || 0) + 1;
  if (star === 3) save.themePerfects[save.theme] = (save.themePerfects[save.theme] || 0) + 1;
  unlockedOutfits = playVariants.filter((v, i) => !earnedBefore[i] && isEarned(save, save.theme, v));
  completionReward = clearFirst ? 30 : 10;
  if (g.dailyDate && !save.dailyDone[g.dailyDate]) {
    save.dailyDone[g.dailyDate] = true;
    completionReward += 50;
  }
  save.coins += completionReward;
  persist(save);
  const screen = document.querySelector<HTMLElement>('.play-screen');
  if (screen) {
    screen.classList.add('victory-active');
    const veil = document.createElement('div');
    veil.className = 'victory-veil';
    veil.innerHTML = `<span class="victory-ring"></span><strong>COMPLETE!</strong><small>STAGE ${pad(n)}</small>`;
    screen.append(veil);
    if (!save.reduceMotion) {
      for (let i = 0; i < 42; i++) {
        const bit = document.createElement('i');
        bit.className = 'victory-bit';
        bit.style.setProperty('--x', `${(i * 73) % 100}%`);
        bit.style.setProperty('--delay', `${(i % 9) * 0.045}s`);
        bit.style.setProperty('--drift', `${(i % 2 ? 1 : -1) * (30 + (i % 7) * 12)}px`);
        screen.append(bit);
      }
    }
  }
  window.clearTimeout(clearTimer);
  clearTimer = window.setTimeout(() => {
    if (game === g) {
      overlay = 'clear';
      render();
      revealOutfits();
    }
  }, save.reduceMotion ? 180 : 900);
}

// One skippable reveal per premium reward, highest rank first.
function revealOutfits() {
  const queue = unlockedOutfits.filter(v => ['SSR', 'UR'].includes(rarity[v]))
    .sort((a,b) => Number(rarity[b] === 'UR') - Number(rarity[a] === 'UR'));
  if (!queue.length) return;
  const panel = document.createElement('dialog');
  panel.className = 'prize-dialog reveal';
  panel.setAttribute('aria-labelledby', 'prize-name');
  panel.onclose = () => panel.remove();
  const show = () => {
    const v = queue.shift();
    if (v === undefined) { panel.close(); return; }
    const rank = rarity[v];
    panel.dataset.rank = rank;
    panel.innerHTML = `<small>新しい衣装を獲得！</small>
      <div class="relic"><i aria-hidden="true"></i>${actorBadge(currentTheme,v)}</div>
      <strong>${rank}</strong><h2 id="prize-name">${esc(variantName(currentTheme,v))}</h2>
      <button class="primary wide">この衣装を着る</button>
      <button class="quiet">${queue.length ? '次の衣装を見る' : 'クリア結果へ'}</button>`;
    panel.querySelector('button')!.onclick = () => {
      save.outfits[save.theme] = v;
      if (!persist(save)) toast('衣装の設定を保存できませんでした');
      render();
      show();
    };
    panel.querySelector<HTMLButtonElement>('.quiet')!.onclick = show;
    if (!panel.open) panel.showModal();
    panel.querySelector('button')!.focus();
    sound(save, currentTheme, rank === 'UR' ? 'UR' : 'SSR');
    if (!save.reduceMotion) vibrate(rank === 'UR' ? [25,45,25,45,40] : [18,40,25]);
  };
  document.body.append(panel);
  show();
}

function strokeEffect(svg: SVGSVGElement, v: Vertex, combo: number) {
  if (save.reduceMotion) return;
  const frame = svg.parentElement;
  if (!frame || !game) return;
  const size = boardSize(game);
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const x = (vertexCoord(v.c) * rect.width) / size;
  const y = (vertexCoord(v.r) * rect.height) / size;
  for (let i = 0; i < Math.min(13, 6 + combo); i++) {
    const spark = document.createElement('i');
    spark.className = 'stroke-spark';
    spark.style.setProperty('--hue', String((i * 69 + combo * 24) % 360));
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.setProperty('--dx', `${Math.cos(i * 2.4) * (14 + (i % 3) * 8)}px`);
    spark.style.setProperty('--dy', `${Math.sin(i * 2.4) * (14 + (i % 3) * 8)}px`);
    frame.append(spark);
    window.setTimeout(() => spark.remove(), 480);
  }
}

function strokeBanner(svg: SVGSVGElement, label: string) {
  const frame = svg.parentElement;
  if (!frame) return;
  frame.querySelector('.stroke-banner')?.remove();
  const banner = document.createElement('div');
  banner.className = 'stroke-banner';
  banner.textContent = label;
  frame.append(banner);
  window.setTimeout(() => banner.remove(), 1000);
}

function bindBoard() {
  const svg = document.querySelector<SVGSVGElement>('#puzzle-board');
  if (!svg) return;
  type Stroke = {
    id: number;
    start: { x: number; y: number };
    vertex: Vertex;
    moved: boolean;
    dead: boolean;
    path: string[];
    run: number;
  };
  let stroke: Stroke | null = null;
  svg.addEventListener('pointerdown', e => {
    if (!game || game.over || stroke) return;
    e.preventDefault();
    const point = boardPoint(game, svg, e.clientX, e.clientY);
    if (!point) return;
    const vertex = closestVertex(game, point);
    stroke = { id: e.pointerId, start: point, vertex, moved: false, dead: false, path: [], run: 0 };
    activeHead = vertex;
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
    refreshBoard();
  });
  svg.addEventListener('pointermove', e => {
    if (!game || !stroke || stroke.id !== e.pointerId || stroke.dead || game.over) return;
    const point = boardPoint(game, svg, e.clientX, e.clientY);
    if (!point) return;
    if (!stroke.moved && !movedEnough(point, stroke.start)) return;
    stroke.moved = true;
    const target = nearVertex(game, point);
    if (!target) return;
    while ((target.r !== stroke.vertex.r || target.c !== stroke.vertex.c) && !stroke.dead && game && !game.over) {
      const next = nextVertex(stroke.vertex, target);
      const edge = edgeBetween(stroke.vertex, next);
      const key = edgeKey(edge);
      if (hasLine(game, edge)) {
        if (stroke.path[stroke.path.length - 1] === key) {
          eraseLine(game, edge);
          lastHead = next;
          stroke.path.pop();
          stroke.run = Math.max(0, stroke.run - 1);
          sound(save, currentTheme, 'mark');
        }
      } else if (game.auto.has(key)) {
        stroke.dead = true;
        break;
      } else {
        const result = applyEdge(edge);
        if (result?.kind === 'wrong' || result?.kind === 'gameover') {
          stroke.dead = true;
          break;
        }
        if (result?.kind === 'line' || result?.kind === 'clear') {
          stroke.path.push(key);
          lastHead = next;
          stroke.run++;
          strokeEffect(svg, next, game.combo);
          if (game.combo >= 5 && game.combo % 5 === 0) {
            strokeBanner(svg, game.combo >= 10 ? `FEVER!  ${game.combo} COMBO` : `${game.combo} COMBO!`);
          }
        }
      }
      stroke.vertex = next;
      activeHead = next;
      if (!game.over) refreshBoard();
    }
  });
  const endStroke = (e: PointerEvent, cancel = false) => {
    if (!stroke || stroke.id !== e.pointerId) return;
    const finished = stroke;
    stroke = null;
    activeHead = null;
    if (!game || game.over) return;
    if (!cancel && !finished.moved) {
      const edge = nearestEdge(game, svg, e.clientX, e.clientY);
      if (edge) {
        if (hasLine(game, edge)) {
          eraseLine(game, edge);
          sound(save, currentTheme, 'mark');
        } else {
          tapMark(game, edge);
          sound(save, currentTheme, 'mark');
        }
      }
    } else if (!finished.dead && finished.run >= 5) {
      strokeBanner(svg, `ひとふで ×${finished.run}`);
      vibrate([12, 25, 12]);
    }
    refreshBoard();
    checkpoint();
  };
  svg.addEventListener('pointerup', e => endStroke(e));
  svg.addEventListener('pointercancel', e => endStroke(e, true));
}

async function shareResult() {
  if (!game) return;
  const g = game;
  const url = new URL(Capacitor.isNativePlatform() ? 'https://snake-puzzle.erato-pj-5830.chatgpt.site/' : location.href);
  url.search = `?stage=${g.puzzle.number}&theme=${save.theme}`;
  const title = `ループアーケード STAGE ${pad(g.puzzle.number)} · ${'★'.repeat(stars(g))}`;
  const text = `${title}\n${fmt(g.elapsed)} / ${finalScore(g).toLocaleString()} PTS\nあなたもこの問題に挑戦！`;
  if (Capacitor.isNativePlatform()) {
    try { await Share.share({title,text,url:url.href}); }
    catch (err) { if (!/cancel/i.test(String(err))) toast('共有できませんでした'); }
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const c = canvas.getContext('2d');
  if (!c) return;
  const grd = c.createLinearGradient(0, 0, 1080, 1080);
  grd.addColorStop(0, currentTheme.background);
  grd.addColorStop(1, '#27376a');
  c.fillStyle = grd;
  c.fillRect(0, 0, 1080, 1080);
  c.strokeStyle = currentTheme.primary;
  c.lineWidth = 12;
  c.strokeRect(58, 58, 964, 964);
  c.textAlign = 'center';
  c.fillStyle = '#fff';
  c.font = 'bold 60px system-ui';
  c.fillText('ループアーケード', 540, 210);
  c.fillStyle = currentTheme.primary;
  c.font = 'bold 38px system-ui';
  c.fillText(`STAGE ${pad(g.puzzle.number)} · ${currentTheme.name}`, 540, 330);
  c.font = 'bold 170px system-ui';
  c.fillText('★'.repeat(stars(g)), 540, 570);
  c.fillStyle = '#fff';
  c.font = 'bold 60px system-ui';
  c.fillText(`${fmt(g.elapsed)}    ${finalScore(g).toLocaleString()} PTS`, 540, 715);
  c.font = '38px system-ui';
  c.fillText('あなたもこの問題に挑戦！', 540, 880);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  try {
    if (blob && navigator.canShare?.({ files: [new File([blob], 'loop-arcade.png', { type: 'image/png' })] })) {
      await navigator.share({
        title,
        text,
        url: url.href,
        files: [new File([blob], 'loop-arcade.png', { type: 'image/png' })]
      });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url: url.href });
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${text}\n${url.href}`);
      toast('挑戦リンクをコピーしました');
      return;
    }
    toast('シェアできませんでした');
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast('シェアできませんでした');
  }
}

app.addEventListener('click', e => {
  const target = e.target as Element;
  if (target.matches('[data-dismiss="modal"]') && (overlay === 'login' || overlay === 'help')) {
    overlay = 'none';
    render();
    return;
  }
  const button = target.closest<HTMLButtonElement>('button');
  if (!button) return;
  if (button.dataset.action === 'reload') {
    void init();
    return;
  }
  if (!save) return;
  const destination = button.dataset.tab as Tab | undefined;
  if (destination) {
    clearTimers();
    game = null;
    overlay = 'none';
    tab = destination;
    sound(save, currentTheme, 'button');
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (button.dataset.theme) {
    setTheme(button.dataset.theme as ThemeId);
    return;
  }
  if (button.dataset.stage) {
    if (button.classList.contains('mission') && readSession() &&
        !window.confirm('中断中の問題を上書きして、最初から挑戦しますか？')) return;
    start(Number(button.dataset.stage));
    return;
  }
  if (button.dataset.outfit !== undefined) {
    const value = Number(button.dataset.outfit);
    const key = `${save.theme}:${value}`;
    const unlock = UNLOCKS[value];
    if (!unlock) return;
    if (!isEarned(save, save.theme, value)) {
      if (unlock.kind !== 'coins') {
        document.getElementById('mission-' + value)?.scrollIntoView({ block: 'center' });
        toast(unlockText(save, save.theme, value));
        return;
      }
      if (save.coins < unlock.amount) {
        toast(`コインがあと${unlock.amount - save.coins}必要です`);
        return;
      }
      save.coins -= unlock.amount;
      save.owned.push(key);
      sound(save, currentTheme, 'reward');
      toast(`${variantName(currentTheme, value)}を入手！`);
    }
    save.outfits[save.theme] = value;
    persist(save);
    render();
    return;
  }
  switch (button.dataset.action) {
    case 'purchase':
    case 'restore':
      if(ios && !busy && tab==='themes') void syncShop(button.dataset.action);
      break;
    case 'draw': {
      if(tab!=='wardrobe' || document.querySelector('dialog[open]')) break;
      const reward=draw(save,tokyoDate(),pass);
      if(!reward){render();break;}
      if(!persist(reward.next)){toast('保存できませんでした。コインは消費していません');break;}
      save=reward.next;
      const {t,v}=reward.item;
      sound(save,t,'reward');vibrate([12,25,12]);render();
      const panel=document.createElement('dialog');
      panel.className='prize-dialog';
      panel.innerHTML=`<span class="eyebrow">NEW · ${rarity[v]} · ${t.name}</span><div>${actorBadge(t,v)}</div><h2>${variantName(t,v)} を獲得！</h2><p>${reward.price?'✦ '+reward.price+' 使用':'本日の無料分'} · 残り ✦ ${save.coins}</p><button class="primary wide">この姿で遊ぶ</button><button class="quiet">閉じる</button>`;
      document.body.append(panel);
      panel.onclose=()=>panel.remove();
      panel.querySelector('button')!.onclick=()=>{panel.close();if(left(t.id))return;save.outfits[t.id]=v;tab='home';setTheme(t.id);window.scrollTo(0,0);};
      panel.querySelector<HTMLButtonElement>('.quiet')!.onclick=()=>panel.close();
      panel.showModal();
      break;
    }
    case 'continue':
      { const resume=readSession();
        if (!resume) start(nextStage());
        else {
          clearTimers(); pausedAt=0; wrongEdge=activeHead=null;
          game=resume.game; lastHead=resume.head; hint=resume.hint;
          overlay='none'; render(); window.scrollTo(0,0);
        }
      }
      break;
    case 'daily':
      start(dailyNumber(tokyoDate()), tokyoDate());
      break;
    case 'login':
      overlay = 'login';
      render();
      break;
    case 'claim': {
      const reward = claimLogin(save);
      if (reward) {
        overlay = 'none';
        sound(save, currentTheme, 'reward');
        const parts: string[] = [];
        if (reward.coins) parts.push(`✦ ${reward.coins}`);
        if (reward.hints) parts.push(`ヒント ×${reward.hints}`);
        toast(`${reward.day}日目の報酬：${parts.join(' · ')}`);
        render();
      }
      break;
    }
    case 'close':
      overlay = 'none';
      render();
      break;
    case 'help':
      overlay = 'help';
      render();
      break;
    case 'leave':
      checkpoint();
      clearTimers();
      game = null;
      overlay = 'none';
      tab = 'home';
      render();
      break;
    case 'retry':
      if (game && !game.over && (totalLines(game) || game.mistakes || game.manual.size) && !window.confirm('この問題を最初からやり直しますか？')) break;
      if (game) start(game.puzzle.number, game.dailyDate, !!game.challenge);
      break;
    case 'next': {
      if (!game) break;
      const n = game.puzzle.number;
      game = null;
      overlay = 'none';
      if (n < puzzles.length) start(n + 1);
      else {
        tab = 'home';
        render();
      }
      break;
    }
    case 'share':
      void shareResult();
      break;
    case 'undo':
      if (game && undo(game)) {
        window.clearTimeout(wrongTimer);
        checkpoint();
        wrongEdge = null;
        document.querySelector('.mistake-callout')?.remove();
        document.querySelector('.play-screen')?.classList.remove('mistake-flash');
        document.querySelector('.board-frame')?.classList.remove('mistake-shake');
        sound(save, currentTheme, 'button');
        refreshBoard();
      }
      break;
    case 'hint':
      if (!game || game.over) break;
      if (hint && !hasLine(game, hint)) {
        toast('光る辺に線を引こう');
        break;
      }
      if (save.hintTokens <= 0) {
        toast('ヒントがありません。ログイン報酬で入手できます');
        break;
      }
      hint = useHint(game);
      if (hint) {
        save.hintTokens--;
        checkpoint();
        persist(save);
        sound(save, currentTheme, 'button');
        toast('光る辺に線を引こう');
        refreshBoard();
      }
      break;
    case 'sound':
      save.sound = !save.sound;
      persist(save);
      render();
      break;
    case 'motion':
      save.reduceMotion = !save.reduceMotion;
      persist(save);
      render();
      break;
  }
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (overlay === 'login' || overlay === 'help')) {
    overlay = 'none';
    render();
  }
});

window.setInterval(() => {
  if (game && !game.over && !pausedAt) {
    const clock = document.querySelector('#clock');
    if (clock) clock.textContent = fmt(Math.floor((Date.now() - game.started) / 1000));
  }
}, 1000);

function renderLoadError() {
  app.innerHTML = `<div class="app-shell load-error"><section class="popup" role="alert"><span class="eyebrow">OFFLINE OR NETWORK ERROR</span><h1>パズルを読み込めませんでした</h1><p>もう一度読み込んでください。</p><button type="button" class="primary wide" data-action="reload">再読み込み</button></section></div>`;
}

async function init() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/puzzles.json`);
    if (!response.ok) throw new Error(`Puzzle data unavailable (${response.status})`);
    const loaded: unknown = await response.json();
    if (!Array.isArray(loaded) || loaded.length === 0) throw new Error('Invalid puzzle data');
    puzzles = loaded as Puzzle[];
  } catch {
    renderLoadError();
    return;
  }

  save = loadSave(puzzles);
  if(ios) {
    void shop.addListener('changed',()=>void syncShop()).catch(()=>{});
    void App.addListener('appStateChange',({isActive})=>{if(isActive)void syncShop();});
    try { pass=(await shop.state()).unlocked; } catch { pass=false; }
  }
  if(left(save.theme)) save.theme=THEMES[0].id;
  save.visits++;
  persist(save);
  currentTheme = byTheme(save.theme);

  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('stage'));
  const requestedTheme = params.get('theme');
  if (requestedTheme && THEMES.some(t => t.id === requestedTheme && !left(t.id))) {
    save.theme = requestedTheme as ThemeId;
    currentTheme = byTheme(save.theme);
  }
  const today = tokyoDate();
  const dailyParam = params.get('daily');
  const validDaily = dailyParam === today && requested === dailyNumber(today) ? today : undefined;
  if (params.has('stage') && Number.isInteger(requested) && requested >= 1 && requested <= puzzles.length) {
    start(requested, validDaily, true);
  } else {
    render();
  }

  if(ios && !save.legacyThemes) void syncShop();
  if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  }
}

void init();
