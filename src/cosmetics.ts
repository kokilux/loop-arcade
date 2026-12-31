import type { Theme, ThemeId } from './data';
import type { Save } from './store';

export const OUTFIT_NAMES: Record<ThemeId, readonly string[]> = {
  maze: ['ひかり', 'チェリー', 'ゴールド', 'ボーナス', 'ゴースト', 'ハイスコア', '稲妻ダッシュ', '月夜の迷路', '虹の鍵', '星喰い'],
  lcd: ['セピア', 'インク', '夕焼け', 'ドット', '残像', 'クリスタル', '放電セル', '夜光液晶', '偏光プリズム', '零式ドット'],
  defense: ['ルクス', 'コメット', 'ソーラー', 'エース', 'ノヴァ', 'オーロラ', '閃光ジェット', '月面探査', '星雲の翼', '超新星'],
  tower: ['リベット', 'スチール', 'ブラス', 'ルーフ', 'スモーク', 'スカイライン', '電撃リフト', '夜警隊', '天空回廊', '黄金都市'],
  ruins: ['石板', '苔むす', '琥珀', '秘文', '星の祭壇', '古代王', '雷の紋章', '月の神官', '七色の秘宝', '太陽神'],
  highway: ['ターボ', 'クローム', 'サンライズ', 'ブースト', 'ミッドナイト', '流星', '電光ドリフト', '夜間飛行', '虹の峠', '光速王'],
  vector: ['線光', 'シアン', 'アンバー', '座標', '深層', '無限光', 'パルス', '月蝕', '万華鏡', '超次元'],
  arena: ['スパーク', '紅蓮', '蒼雷', '挑戦者', 'チャンピオン', '王者', '電撃拳', '影武者', '七星武闘', '神闘士'],
  garden: ['風切り', '木漏れ日', '桜風', '追い風', '虹の庭', '新緑王', '雷鳥', '月見草', '虹色の蝶', '天空の花'],
  rhythm: ['ビート', 'シンセ', 'ルビー', 'アンコール', 'オーバードライブ', 'フィナーレ', '雷鳴ビート', '月光ソロ', '虹の和音', '絶対音感']
};

export const rarity = ['N','N','R','R','SR','SSR','SR','SR','SSR','UR'];
type Goal = { combo?: number; noHint?: boolean; label: string; first: number; last: number; stars: number; count: number };
export type Unlock = { kind: 'free' | 'coins'; amount: number } | { kind: 'play'; goals: Goal[] };

export const UNLOCKS: Unlock[] = [
  { kind: 'free', amount: 0 },
  { kind: 'coins', amount: 180 },
  { kind: 'coins', amount: 350 },
  { kind: 'play', goals: [{ label: 'クリア', first: 1, last: 100, stars: 1, count: 3 }] },
  { kind: 'play', goals: [{ label: '中級以上 ★2以上', first: 41, last: 100, stars: 2, count: 5 }] },
  { kind: 'play', goals: [
    { label: '上級 ★3', first: 61, last: 80, stars: 3, count: 2 },
    { label: '達人 ★3', first: 81, last: 100, stars: 3, count: 1 }
  ] },
  { kind: 'play', goals: [{ label: '中級以上 15コンボ', first: 41, last: 100, stars: 1, count: 3, combo: 15 }] },
  { kind: 'play', goals: [{ label: 'ヒントなし', first: 1, last: 100, stars: 1, count: 8, noHint: true }] },
  { kind: 'play', goals: ['入門','初級','中級','上級','達人'].map((name, i) => ({
    label: name + ' ★3', first: 20*i+1, last: 20*i+20, stars: 3, count: 2
  })) },
  { kind: 'play', goals: [{ label: '達人 ★3', first: 81, last: 100, stars: 3, count: 10 }] }
];

export const playVariants = UNLOCKS.flatMap((u,i) => u.kind === 'play' ? [i] : []);

export function recordMastery(save: Save, id: ThemeId, stage: number, stars: number, combo = 0, hints?: number) {
  const key = id + ':' + stage;
  if (hints === 0 || stars === 3) save.noHint[key] = true;
  save.bestCombo[key] = Math.max(save.bestCombo[key] || 0, combo);
  save.mastery[key] = Math.max(save.mastery[key] || 0, stars);
}

export function missions(save: Save, id: ThemeId, v: number) {
  const u = UNLOCKS[v];
  if (u?.kind !== 'play') return [];
  return u.goals.map(({ label, first, last, stars, count, combo, noHint }) => {
    const pending: number[] = [];
    let done = 0;
    for (let n = first; n <= last && done < count; n++) {
      const key = id + ':' + n;
      if (save.mastery[key] >= stars && (!combo || save.bestCombo[key] >= combo) &&
          (!noHint || save.noHint[key])) done++;
      else pending.push(n);
    }
    return { label, done, count, pending: done === count ? [] : pending };
  });
}

export const variantName = (t: Theme, v: number) => OUTFIT_NAMES[t.id][v] || OUTFIT_NAMES[t.id][0];

export const isEarned = (save: Save, id: ThemeId, v: number) =>
  v === 0 ||
  save.owned.includes(`${id}:${v}`) ||
  (UNLOCKS[v]?.kind === 'play' && missions(save, id, v).every(m => m.done === m.count));

export function unlockText(save: Save, id: ThemeId, v: number): string {
  if (isEarned(save, id, v)) return '入手済み';
  const u = UNLOCKS[v];
  if (u?.kind === 'coins') return `${u.amount} ✦ で入手`;
  const m = missions(save, id, v).find(m => m.done < m.count);
  return m ? `${m.label} ${m.done}/${m.count}問` : '';
}

export function colors(t: Theme, v: number) {
  const palettes: [string, string][] = [
    [t.primary, t.secondary],
    [t.secondary, t.primary],
    ['#fff2b0', t.primary],
    ['#ffa9e8', t.secondary],
    ['#a4fff5', '#e9a9ff'],
    ['#ffffff', t.primary],
    ['#ffda38', '#ff5349'],
    ['#c4baff', '#6255c2'],
    ['#82ffda', '#ed51a9'],
    ['#ffbe55', '#772854']
  ];
  const [primary, secondary] = palettes[v] || palettes[0];
  return { primary, secondary };
}
