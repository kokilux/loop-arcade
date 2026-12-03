import type { Puzzle } from './data';

export type Edge = { axis: 'h' | 'v'; r: number; c: number };
export type Move = { kind: 'line' | 'mark' | 'wrong' | 'skip' | 'clear' | 'gameover'; edge: Edge };
export type Game = {
  puzzle: Puzzle;
  h: number[][];
  v: number[][];
  manual: Set<string>;
  auto: Set<string>;
  earned: Set<string>;
  lives: number;
  mistakes: number;
  combo: number;
  maxCombo: number;
  score: number;
  started: number;
  elapsed: number;
  hintsUsed: number;
  history: { h: number[][]; v: number[][]; manual: string[] }[];
  lastEdge: Edge | null;
  dailyDate?: string;
  challenge?: boolean;
  over: boolean;
  won: boolean;
};

export const edgeKey = (e: Edge) => `${e.axis}${e.r},${e.c}`;

export function newGame(puzzle: Puzzle, dailyDate?: string, challenge = false): Game {
  const n = puzzle.size;
  const game: Game = {
    puzzle,
    h: Array.from({ length: n + 1 }, () => Array(n).fill(0)),
    v: Array.from({ length: n }, () => Array(n + 1).fill(0)),
    manual: new Set(),
    auto: new Set(),
    earned: new Set(),
    lives: 3,
    mistakes: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    started: Date.now(),
    elapsed: 0,
    hintsUsed: 0,
    history: [],
    lastEdge: null,
    dailyDate,
    challenge,
    over: false,
    won: false
  };
  recomputeAuto(game);
  return game;
}

export const hasLine = (g: Game, e: Edge) => !!(e.axis === 'h' ? g.h : g.v)[e.r]?.[e.c];
export const solutionHas = (g: Game, e: Edge) => !!(e.axis === 'h' ? g.puzzle.horizontal : g.puzzle.vertical)[e.r]?.[e.c];

export function isValidEdge(p: Puzzle, e: Edge): boolean {
  const n = p.size;
  if (!Number.isInteger(e.r) || !Number.isInteger(e.c)) return false;
  return e.axis === 'h'
    ? e.r >= 0 && e.r <= n && e.c >= 0 && e.c < n
    : e.r >= 0 && e.r < n && e.c >= 0 && e.c <= n;
}

export function allEdges(p: Puzzle): Edge[] {
  const result: Edge[] = [];
  const n = p.size;
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) result.push({ axis: 'h', r, c });
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) result.push({ axis: 'v', r, c });
  return result;
}

export const totalLines = (g: Game) => g.h.flat().reduce((a, b) => a + b, 0) + g.v.flat().reduce((a, b) => a + b, 0);
export const requiredLines = (p: Puzzle) => p.horizontal.flat().reduce((a, b) => a + b, 0) + p.vertical.flat().reduce((a, b) => a + b, 0);

function clone(g: Game) {
  g.history.push({ h: g.h.map(x => x.slice()), v: g.v.map(x => x.slice()), manual: [...g.manual] });
  if (g.history.length > 100) g.history.shift();
}

export function undo(g: Game): boolean {
  const last = g.history.pop();
  if (!last || g.over) return false;
  g.h = last.h;
  g.v = last.v;
  g.manual = new Set(last.manual);
  g.combo = 0;
  g.lastEdge = null;
  recomputeAuto(g);
  return true;
}

export function tapMark(g: Game, e: Edge): Move {
  if (g.over || !isValidEdge(g.puzzle, e) || hasLine(g, e)) return { kind: 'skip', edge: e };
  clone(g);
  const key = edgeKey(e);
  if (g.manual.has(key)) g.manual.delete(key);
  else g.manual.add(key);
  recomputeAuto(g);
  return { kind: 'mark', edge: e };
}

export function eraseLine(g: Game, e: Edge): boolean {
  if (g.over || !isValidEdge(g.puzzle, e) || !hasLine(g, e)) return false;
  clone(g);
  (e.axis === 'h' ? g.h : g.v)[e.r][e.c] = 0;
  g.combo = Math.max(0, g.combo - 1);
  g.lastEdge = null;
  recomputeAuto(g);
  return true;
}

export function drawLine(g: Game, e: Edge): Move {
  if (g.over || !isValidEdge(g.puzzle, e) || hasLine(g, e)) return { kind: 'skip', edge: e };
  if (!solutionHas(g, e)) {
    clone(g);
    g.manual.add(edgeKey(e));
    g.mistakes++;
    g.lives--;
    g.combo = 0;
    if (g.lives <= 0) g.over = true;
    recomputeAuto(g);
    return { kind: g.over ? 'gameover' : 'wrong', edge: e };
  }
  clone(g);
  g.manual.delete(edgeKey(e));
  (e.axis === 'h' ? g.h : g.v)[e.r][e.c] = 1;
  g.combo++;
  g.maxCombo = Math.max(g.maxCombo, g.combo);
  const key = edgeKey(e);
  if (!g.earned.has(key)) {
    g.score += 100 + Math.min(15, g.combo) * 10;
    g.earned.add(key);
  }
  g.lastEdge = e;
  recomputeAuto(g);
  if (totalLines(g) === requiredLines(g.puzzle)) {
    g.won = g.over = true;
    g.elapsed = Math.max(1, Math.floor((Date.now() - g.started) / 1000));
    return { kind: 'clear', edge: e };
  }
  return { kind: 'line', edge: e };
}

export function useHint(g: Game): Edge | null {
  if (g.over) return null;
  const candidate = allEdges(g.puzzle).find(e => solutionHas(g, e) && !hasLine(g, e));
  if (candidate) g.hintsUsed++;
  return candidate ?? null;
}

export function recomputeAuto(g: Game) {
  const set = new Set<string>();
  const n = g.puzzle.size;
  const add = (e: Edge) => {
    if (!hasLine(g, e) && !g.manual.has(edgeKey(e))) set.add(edgeKey(e));
  };
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const clue = g.puzzle.clues[r][c];
      if (clue < 0) continue;
      const edges: Edge[] = [
        { axis: 'h', r, c },
        { axis: 'h', r: r + 1, c },
        { axis: 'v', r, c },
        { axis: 'v', r, c: c + 1 }
      ];
      if (edges.filter(e => hasLine(g, e)).length === clue) edges.forEach(add);
    }
  }
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c <= n; c++) {
      const edges: Edge[] = [];
      if (c > 0) edges.push({ axis: 'h', r, c: c - 1 });
      if (c < n) edges.push({ axis: 'h', r, c });
      if (r > 0) edges.push({ axis: 'v', r: r - 1, c });
      if (r < n) edges.push({ axis: 'v', r, c });
      if (edges.filter(e => hasLine(g, e)).length === 2) edges.forEach(add);
    }
  }
  g.auto = set;
}

export function finalScore(g: Game): number {
  const timeBonus = Math.max(0, 600 - Math.floor(g.elapsed * 3));
  const perfect = g.mistakes === 0 ? 500 : 0;
  return Math.max(0, g.score + timeBonus + perfect - Math.min(300, g.hintsUsed * 100));
}

export function stars(g: Game): number {
  return g.mistakes === 0 && g.hintsUsed === 0 ? 3 : g.mistakes <= 1 ? 2 : 1;
}
