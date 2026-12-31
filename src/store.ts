import { THEMES, type ThemeId, type Puzzle, tokyoDate } from './data';

export type RecordScore = { stars: number; bestTime: number; bestScore: number };
export type LoginReward = { day: number; coins: number; hints: number };

export const LOGIN_REWARDS: readonly LoginReward[] = [
  { day: 1, coins: 20, hints: 0 },
  { day: 2, coins: 30, hints: 0 },
  { day: 3, coins: 40, hints: 0 },
  { day: 4, coins: 0, hints: 2 },
  { day: 5, coins: 60, hints: 0 },
  { day: 6, coins: 80, hints: 0 },
  { day: 7, coins: 120, hints: 1 }
];

export type Save = {
  version: 2;
  legacyThemes?: boolean;
  drawDate?: string;
  theme: ThemeId;
  outfits: Record<string, number>;
  owned: string[];
  records: Record<string, RecordScore>;
  bestCombo: Record<string, number>;
  noHint: Record<string, boolean>;
  mastery: Record<string, number>;
  themeWins: Record<string, number>;
  themePerfects: Record<string, number>;
  coins: number;
  hintTokens: number;
  sound: boolean;
  reduceMotion: boolean;
  lastLogin: string;
  loginDay: number;
  claimedDate: string;
  dailyDone: Record<string, boolean>;
  visits: number;
  tutorialDone: boolean;
};

const KEY = 'loop-arcade-save-v2';
const VALID_THEMES = new Set<string>(THEMES.map(t => t.id));

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const blank = (): Save => ({
  version: 2,
  legacyThemes: false,
  theme: 'maze',
  outfits: {},
  owned: [],
  records: {},
  bestCombo: {},
  noHint: {},
  mastery: {},
  themeWins: {},
  themePerfects: {},
  coins: 120,
  hintTokens: 2,
  sound: true,
  reduceMotion: prefersReducedMotion(),
  lastLogin: '',
  loginDay: 0,
  claimedDate: '',
  dailyDone: {},
  visits: 0,
  tutorialDone: false
});

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const nonNegInt = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

function sanitizeNumberMap(v: unknown): Record<string, number> {
  if (!isPlainObject(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, raw] of Object.entries(v)) {
    const n = nonNegInt(raw, -1);
    if (n >= 0) out[k] = n;
  }
  return out;
}

function sanitizeBoolMap(v: unknown): Record<string, boolean> {
  if (!isPlainObject(v)) return {};
  const out: Record<string, boolean> = {};
  for (const [k, raw] of Object.entries(v)) {
    if (typeof raw === 'boolean') out[k] = raw;
  }
  return out;
}

function sanitizeRecords(v: unknown): Record<string, RecordScore> {
  if (!isPlainObject(v)) return {};
  const out: Record<string, RecordScore> = {};
  for (const [k, raw] of Object.entries(v)) {
    if (!isPlainObject(raw)) continue;
    const stars = Math.min(3, Math.max(1, nonNegInt(raw.stars, 1)));
    const bestTime = nonNegInt(raw.bestTime, 0);
    const bestScore = nonNegInt(raw.bestScore, 0);
    out[k] = { stars, bestTime, bestScore };
  }
  return out;
}

function sanitizeSave(parsed: unknown): Save {
  const base = blank();
  if (!isPlainObject(parsed)) return base;
  const theme: ThemeId = typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme)
    ? (parsed.theme as ThemeId)
    : base.theme;
  const owned = Array.isArray(parsed.owned)
    ? parsed.owned.filter((x): x is string => typeof x === 'string')
    : base.owned;
  const themeWins = sanitizeNumberMap(parsed.themeWins);
  const themePerfects = sanitizeNumberMap(parsed.themePerfects);
  const outfits = sanitizeNumberMap(parsed.outfits);
  // Old saves counted repetitions without recording which puzzles were solved.
  if (parsed.mastery === undefined) {
    for (const { id } of THEMES) {
      for (const v of [3, 4, 5]) {
        const earned = v === 5 ? themePerfects[id] >= 10 : themeWins[id] >= (v === 3 ? 3 : 15);
        if ((earned || outfits[id] === v) && !owned.includes(id + ':' + v)) owned.push(id + ':' + v);
      }
    }
  }
  const mastery = Object.fromEntries(Object.entries(sanitizeNumberMap(parsed.mastery))
    .filter(([key, value]) => VALID_THEMES.has(key.split(':')[0]) &&
      /^[a-z]+:([1-9][0-9]?|100)$/.test(key) && value >= 1 && value <= 3));
  const loginDay = Math.min(LOGIN_REWARDS.length, nonNegInt(parsed.loginDay, base.loginDay));
  return {
    version: 2,
    legacyThemes: parsed.legacyThemes === true || (parsed.legacyThemes === undefined && parsed.version === 2),
    drawDate: typeof parsed.drawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.drawDate) ? parsed.drawDate : '',
    theme,
    outfits,
    mastery,
    bestCombo: sanitizeNumberMap(parsed.bestCombo),
    noHint: sanitizeBoolMap(parsed.noHint),
    owned,
    records: sanitizeRecords(parsed.records),
    themeWins,
    themePerfects,
    coins: nonNegInt(parsed.coins, base.coins),
    hintTokens: nonNegInt(parsed.hintTokens, base.hintTokens),
    sound: typeof parsed.sound === 'boolean' ? parsed.sound : base.sound,
    reduceMotion: typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : base.reduceMotion,
    lastLogin: typeof parsed.lastLogin === 'string' ? parsed.lastLogin : base.lastLogin,
    loginDay,
    claimedDate: typeof parsed.claimedDate === 'string' ? parsed.claimedDate : base.claimedDate,
    dailyDone: sanitizeBoolMap(parsed.dailyDone),
    visits: nonNegInt(parsed.visits, base.visits),
    tutorialDone: typeof parsed.tutorialDone === 'boolean' ? parsed.tutorialDone : base.tutorialDone
  };
}

function importOld(save: Save, puzzles: Puzzle[]): Save {
  try {
    const old = JSON.parse(localStorage.getItem('fuunokan-save2') || 'null');
    if (!isPlainObject(old)) return save;
    save.legacyThemes = true;
    const oldThemeIds = ['yuru_yokai', 'yomatsuri', 'okashi', 'park', 'uchu', 'umi', 'halloween', 'xmas', 'neon_circuit', 'pixel'];
    const oldTheme = typeof old.theme === 'string' ? oldThemeIds.indexOf(old.theme) : -1;
    if (oldTheme >= 0 && THEMES[oldTheme]) save.theme = THEMES[oldTheme].id;
    const cleared = isPlainObject(old.cleared) ? old.cleared : {};
    const oldStars = isPlainObject(old.stars) ? old.stars : {};
    const oldBest = isPlainObject(old.best) ? old.best : {};
    const oldBestScore = isPlainObject(old.bestScore) ? old.bestScore : {};
    for (const p of puzzles) {
      const d = p.level;
      const n = (p.number - 1) % 20;
      const keys = [p.legacyId, ...oldThemeIds.map(id => `${id}-${d}-${String(n + 1).padStart(3, '0')}`)];
      if (!keys.some(key => cleared[key])) continue;
      const stars = Math.min(3, Math.max(1, ...keys.map(key => nonNegInt(oldStars[key], 0))));
      const times = keys.map(key => nonNegInt(oldBest[key], 0)).filter(Boolean);
      save.records[p.number] = {
        stars,
        bestTime: times.length ? Math.min(...times) : 0,
        bestScore: Math.max(0, ...keys.map(key => nonNegInt(oldBestScore[key], 0)))
      };
    }
    save.coins = nonNegInt(old.coins, save.coins);
    save.hintTokens = nonNegInt(old.tickets, save.hintTokens);
    save.sound = old.sound !== false;
    save.tutorialDone = !!old.tutDone;
    return save;
  } catch {
    return save;
  }
}

export function loadSave(puzzles: Puzzle[]): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isPlainObject(parsed)) return sanitizeSave(parsed);
    }
  } catch {}
  const state = importOld(blank(), puzzles);
  persist(state);
  return state;
}

export function persist(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch { return false; }
}

function previousTokyoDate(date: string): string {
  const prev = new Date(`${date}T00:00:00+09:00`);
  prev.setUTCDate(prev.getUTCDate() - 1);
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(prev);
}

export function loginStatus(save: Save, today = tokyoDate()): { canClaim: boolean; day: number } {
  const safeDay = Math.min(LOGIN_REWARDS.length, Math.max(1, save.loginDay || 1));
  if (save.claimedDate === today) return { canClaim: false, day: safeDay };
  const yesterday = previousTokyoDate(today);
  const nextDay = save.lastLogin === yesterday ? (save.loginDay % LOGIN_REWARDS.length) + 1 : 1;
  return { canClaim: true, day: nextDay };
}

export function claimLogin(save: Save, today = tokyoDate()): LoginReward | null {
  const status = loginStatus(save, today);
  if (!status.canClaim) return null;
  const reward = LOGIN_REWARDS[status.day - 1] ?? LOGIN_REWARDS[0];
  save.coins += reward.coins;
  save.hintTokens += reward.hints;
  save.loginDay = reward.day;
  save.claimedDate = save.lastLogin = today;
  persist(save);
  return { ...reward };
}

export const completed = (save: Save) => Object.keys(save.records).length;
