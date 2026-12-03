import type { Theme, ThemeId } from './data';
import type { Save } from './store';

export const OUTFIT_NAMES: Record<ThemeId, [string, string, string, string, string, string]> = {
  maze: ['ひかり', 'チェリー', 'ゴールド', 'ボーナス', 'ゴースト', 'ハイスコア'],
  lcd: ['セピア', 'インク', '夕焼け', 'ドット', '残像', 'クリスタル'],
  defense: ['ルクス', 'コメット', 'ソーラー', 'エース', 'ノヴァ', 'オーロラ'],
  tower: ['リベット', 'スチール', 'ブラス', 'ルーフ', 'スモーク', 'スカイライン'],
  ruins: ['石板', '苔むす', '琥珀', '秘文', '星の祭壇', '古代王'],
  highway: ['ターボ', 'クローム', 'サンライズ', 'ブースト', 'ミッドナイト', '流星'],
  vector: ['線光', 'シアン', 'アンバー', '座標', '深層', '無限光'],
  arena: ['スパーク', '紅蓮', '蒼雷', '挑戦者', 'チャンピオン', '王者'],
  garden: ['風切り', '木漏れ日', '桜風', '追い風', '虹の庭', '新緑王'],
  rhythm: ['ビート', 'シンセ', 'ルビー', 'アンコール', 'オーバードライブ', 'フィナーレ']
};

export type Unlock = { kind: 'free' | 'coins' | 'wins' | 'perfect'; amount: number };

export const UNLOCKS: Unlock[] = [
  { kind: 'free', amount: 0 },
  { kind: 'coins', amount: 180 },
  { kind: 'coins', amount: 350 },
  { kind: 'wins', amount: 3 },
  { kind: 'wins', amount: 15 },
  { kind: 'perfect', amount: 10 }
];

export const variantName = (t: Theme, v: number) => OUTFIT_NAMES[t.id][v] || OUTFIT_NAMES[t.id][0];

export const isEarned = (save: Save, id: ThemeId, v: number) =>
  v === 0 ||
  save.owned.includes(`${id}:${v}`) ||
  (v === 3 && (save.themeWins[id] || 0) >= 3) ||
  (v === 4 && (save.themeWins[id] || 0) >= 15) ||
  (v === 5 && (save.themePerfects[id] || 0) >= 10);

export function unlockText(save: Save, id: ThemeId, v: number): string {
  if (isEarned(save, id, v)) return '入手済み';
  const u = UNLOCKS[v];
  if (!u) return '入手済み';
  if (u.kind === 'coins') return `${u.amount} ✦ で入手`;
  if (u.kind === 'wins') return `${save.themeWins[id] || 0}/${u.amount} 回クリア`;
  if (u.kind === 'perfect') return `${save.themePerfects[id] || 0}/${u.amount} 回★3`;
  return '入手済み';
}

export function colors(t: Theme, v: number) {
  const palettes: [string, string][] = [
    [t.primary, t.secondary],
    [t.secondary, t.primary],
    ['#fff2b0', t.primary],
    ['#ffa9e8', t.secondary],
    ['#a4fff5', '#e9a9ff'],
    ['#ffffff', t.primary]
  ];
  const [primary, secondary] = palettes[v] || palettes[0];
  return { primary, secondary };
}
