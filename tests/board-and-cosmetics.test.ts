import { describe, expect, it } from 'vitest';
import {
  CELL,
  PAD,
  boardMarkup,
  boardPoint,
  boardSize,
  closestVertex,
  edgeBetween,
  nearVertex,
  nextVertex
} from '../src/board';
import { colors, isEarned, unlockText, variantName } from '../src/cosmetics';
import { byTheme, dailyNumber, type Puzzle } from '../src/data';
import { drawLine, newGame, tapMark } from '../src/logic';
import type { Save } from '../src/store';

const samplePuzzle: Puzzle = {
  number: 1,
  legacyId: '2x2#board',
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

describe('board geometry and rendering', () => {
  it('computes board size, vertex snapping, and step edges accurately', () => {
    const g = newGame(samplePuzzle);
    expect(boardSize(g)).toBe(2 * CELL + PAD * 2);
    expect(closestVertex(g, { x: PAD + CELL, y: PAD })).toEqual({ r: 0, c: 1 });
    expect(nearVertex(g, { x: PAD + 2, y: PAD + 2 })).toEqual({ r: 0, c: 0 });
    expect(nearVertex(g, { x: PAD + CELL / 2, y: PAD + CELL / 2 })).toBeNull();
    expect(nextVertex({ r: 0, c: 0 }, { r: 0, c: 2 })).toEqual({ r: 0, c: 1 });
    expect(edgeBetween({ r: 0, c: 0 }, { r: 0, c: 1 })).toEqual({ axis: 'h', r: 0, c: 0 });
    expect(edgeBetween({ r: 1, c: 1 }, { r: 0, c: 1 })).toEqual({ axis: 'v', r: 0, c: 1 });
  });

  it('returns null from boardPoint when SVG has zero dimensions', () => {
    const g = newGame(samplePuzzle);
    const fakeSvg = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
    } as unknown as SVGSVGElement;
    expect(boardPoint(g, fakeSvg, 10, 10)).toBeNull();
  });

  it('applies outfit variant palette to fighter markers and trace motifs', () => {
    const g = newGame(samplePuzzle);
    drawLine(g, { axis: 'h', r: 0, c: 0 });
    tapMark(g, { axis: 'h', r: 0, c: 1 });

    const arena = byTheme('arena');
    const variant1 = colors(arena, 1);
    const svg = boardMarkup(g, arena, 1);
    // Fighter marker uses variant primary (`arena.secondary`) and secondary (`arena.primary`).
    expect(svg).toContain(`stroke="${variant1.primary}"`);
    // Variant 1 trace motif uses `variant1.secondary` (`arena.primary`), distinct from the line color.
    expect(svg).toContain(`<circle r="2" fill="${variant1.secondary}"/>`);
  });
});

describe('cosmetics and daily number', () => {
  const baseSave: Save = {
    version: 2,
    theme: 'maze',
    outfits: {},
    owned: ['maze:1'],
    bestCombo: {}, noHint: {},
    mastery: { 'maze:1': 3, 'maze:2': 3, 'maze:3': 1 },
    records: {},
    themeWins: { maze: 3 },
    themePerfects: { maze: 2 },
    coins: 200,
    hintTokens: 2,
    sound: true,
    reduceMotion: false,
    lastLogin: '',
    loginDay: 0,
    claimedDate: '',
    dailyDone: {},
    visits: 1,
    tutorialDone: true
  };

  it('evaluates outfit unlocks and readable unlock labels', () => {
    const maze = byTheme('maze');
    expect(variantName(maze, 0)).toBe('ひかり');
    expect(isEarned(baseSave, 'maze', 0)).toBe(true);
    expect(isEarned(baseSave, 'maze', 1)).toBe(true);
    expect(isEarned(baseSave, 'maze', 2)).toBe(false);
    expect(isEarned(baseSave, 'maze', 3)).toBe(true);
    expect(isEarned(baseSave, 'maze', 4)).toBe(false);
    expect(unlockText(baseSave, 'maze', 2)).toBe('350 ✦ で入手');
    expect(unlockText(baseSave, 'maze', 4)).toBe('中級以上 ★2以上 0/5問');
    expect(unlockText(baseSave, 'maze', 5)).toBe('上級 ★3 0/2問');
  });

  it('produces deterministic daily stage numbers in [1, 100]', () => {
    const a = dailyNumber('2026-12-03');
    const b = dailyNumber('2026-12-03');
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(1);
    expect(a).toBeLessThanOrEqual(100);
  });
});
