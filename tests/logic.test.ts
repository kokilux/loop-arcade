import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../src/data';
import {
  allEdges,
  drawLine,
  edgeKey,
  eraseLine,
  finalScore,
  hasLine,
  isValidEdge,
  newGame,
  requiredLines,
  stars,
  tapMark,
  totalLines,
  undo,
  useHint
} from '../src/logic';

// Minimal valid 2x2 puzzle: single loop around the top-left 1x1 cell (4 edges).
const miniPuzzle: Puzzle = {
  number: 1,
  legacyId: '2x2#test',
  size: 2,
  level: 0,
  clues: [
    [4, 1],
    [1, 0]
  ],
  horizontal: [
    [1, 0],
    [1, 0],
    [0, 0]
  ],
  vertical: [
    [1, 1, 0],
    [0, 0, 0]
  ]
};

describe('logic', () => {
  it('initializes game state and auto-marks edges around 0 clues', () => {
    const g = newGame(miniPuzzle, undefined, true);
    expect(g.lives).toBe(3);
    expect(g.challenge).toBe(true);
    expect(requiredLines(miniPuzzle)).toBe(4);
    expect(totalLines(g)).toBe(0);
    // Clue 0 at (1, 1) automatically marks its 4 surrounding edges.
    expect(g.auto.has(edgeKey({ axis: 'h', r: 1, c: 1 }))).toBe(true);
    expect(g.auto.has(edgeKey({ axis: 'h', r: 2, c: 1 }))).toBe(true);
    expect(g.auto.has(edgeKey({ axis: 'v', r: 1, c: 1 }))).toBe(true);
    expect(g.auto.has(edgeKey({ axis: 'v', r: 1, c: 2 }))).toBe(true);
  });

  it('draws valid lines, tracks combo/score, and completes the puzzle', () => {
    const g = newGame(miniPuzzle);
    expect(drawLine(g, { axis: 'h', r: 0, c: 0 }).kind).toBe('line');
    expect(drawLine(g, { axis: 'v', r: 0, c: 1 }).kind).toBe('line');
    expect(drawLine(g, { axis: 'h', r: 1, c: 0 }).kind).toBe('line');
    const clear = drawLine(g, { axis: 'v', r: 0, c: 0 });
    expect(clear.kind).toBe('clear');
    expect(g.won).toBe(true);
    expect(g.over).toBe(true);
    expect(g.maxCombo).toBe(4);
    expect(stars(g)).toBe(3);
    expect(finalScore(g)).toBeGreaterThan(0);
  });

  it('rejects out-of-bounds edges safely without losing lives', () => {
    const g = newGame(miniPuzzle);
    expect(isValidEdge(miniPuzzle, { axis: 'h', r: -1, c: 0 })).toBe(false);
    expect(isValidEdge(miniPuzzle, { axis: 'h', r: 0, c: 2 })).toBe(false);
    expect(isValidEdge(miniPuzzle, { axis: 'v', r: 2, c: 0 })).toBe(false);
    expect(drawLine(g, { axis: 'h', r: 99, c: 99 }).kind).toBe('skip');
    expect(g.lives).toBe(3);
  });

  it('penalizes wrong edges and triggers gameover after 3 mistakes', () => {
    const g = newGame(miniPuzzle);
    expect(drawLine(g, { axis: 'h', r: 0, c: 1 }).kind).toBe('wrong');
    expect(g.lives).toBe(2);
    expect(g.manual.has(edgeKey({ axis: 'h', r: 0, c: 1 }))).toBe(true);
    expect(drawLine(g, { axis: 'h', r: 2, c: 0 }).kind).toBe('wrong');
    expect(g.lives).toBe(1);
    expect(drawLine(g, { axis: 'v', r: 1, c: 0 }).kind).toBe('gameover');
    expect(g.over).toBe(true);
    expect(g.won).toBe(false);
    expect(stars(g)).toBe(1);
  });

  it('supports manual marks, erasing lines, and undo without double-scoring', () => {
    const g = newGame(miniPuzzle);
    const e = { axis: 'h', r: 0, c: 0 } as const;
    expect(tapMark(g, e).kind).toBe('mark');
    expect(g.manual.has(edgeKey(e))).toBe(true);
    expect(tapMark(g, e).kind).toBe('mark');
    expect(g.manual.has(edgeKey(e))).toBe(false);

    drawLine(g, e);
    const scoreAfterFirst = g.score;
    expect(eraseLine(g, e)).toBe(true);
    expect(hasLine(g, e)).toBe(false);
    drawLine(g, e);
    expect(g.score).toBe(scoreAfterFirst);

    expect(undo(g)).toBe(true);
    expect(hasLine(g, e)).toBe(false);
    expect(g.combo).toBe(0);
  });

  it('returns null from useHint when the game is over and clamps finalScore to >= 0', () => {
    const g = newGame(miniPuzzle);
    const h = useHint(g);
    expect(h).not.toBeNull();
    expect(g.hintsUsed).toBe(1);

    g.over = true;
    expect(useHint(g)).toBeNull();
    expect(g.hintsUsed).toBe(1);

    g.score = 0;
    g.elapsed = 1000;
    g.mistakes = 2;
    g.hintsUsed = 5;
    expect(finalScore(g)).toBe(0);
    expect(allEdges(miniPuzzle)).toHaveLength(12);
  });
});
