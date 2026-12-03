import { beforeEach, describe, expect, it } from 'vitest';
import type { Puzzle } from '../src/data';
import { LOGIN_REWARDS, claimLogin, completed, loadSave, loginStatus, persist } from '../src/store';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

const samplePuzzles: Puzzle[] = [
  {
    number: 1,
    legacyId: '5x5#0001',
    size: 5,
    level: 0,
    clues: [],
    horizontal: [],
    vertical: []
  }
];

describe('store', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true
    });
  });

  it('creates a clean default save when storage is empty', () => {
    const save = loadSave(samplePuzzles);
    expect(save.theme).toBe('maze');
    expect(save.coins).toBe(120);
    expect(save.hintTokens).toBe(2);
    expect(completed(save)).toBe(0);
  });

  it('sanitizes corrupted save payloads instead of producing NaN or invalid themes', () => {
    localStorage.setItem(
      'loop-arcade-save-v2',
      JSON.stringify({
        theme: 'nonexistent-theme',
        coins: 'not-a-number',
        hintTokens: -50,
        owned: 'not-an-array',
        loginDay: 99,
        records: { '1': { stars: 99, bestTime: -5, bestScore: 'bad' }, bad: null }
      })
    );
    const save = loadSave(samplePuzzles);
    expect(save.theme).toBe('maze');
    expect(save.coins).toBe(120);
    expect(save.hintTokens).toBe(2);
    expect(Array.isArray(save.owned)).toBe(true);
    expect(save.loginDay).toBe(7);
    expect(save.records['1']).toEqual({ stars: 3, bestTime: 0, bestScore: 0 });
    expect(save.records['bad']).toBeUndefined();
  });

  it('migrates legacy fuunokan-save2 progress cleanly', () => {
    localStorage.setItem(
      'fuunokan-save2',
      JSON.stringify({
        theme: 'pixel',
        cleared: { '5x5#0001': true },
        stars: { '5x5#0001': 3 },
        best: { '5x5#0001': 42 },
        bestScore: { '5x5#0001': 2400 },
        coins: 500,
        tickets: 5,
        sound: false,
        tutDone: true
      })
    );
    const save = loadSave(samplePuzzles);
    expect(save.theme).toBe('rhythm');
    expect(save.records[1]).toEqual({ stars: 3, bestTime: 42, bestScore: 2400 });
    expect(save.coins).toBe(500);
    expect(save.hintTokens).toBe(5);
    expect(save.sound).toBe(false);
    expect(save.tutorialDone).toBe(true);
  });

  it('handles 7-day login streaks, rollover, missed days, and same-day idempotency', () => {
    const save = loadSave(samplePuzzles);
    persist(save);

    const days = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07'
    ];
    for (let i = 0; i < days.length; i++) {
      const reward = claimLogin(save, days[i]);
      expect(reward).toEqual(LOGIN_REWARDS[i]);
      expect(loginStatus(save, days[i])).toEqual({ canClaim: false, day: i + 1 });
      expect(claimLogin(save, days[i])).toBeNull();
    }

    // Day 7 grants both 120 coins and 1 hint; Day 4 granted 2 hints.
    expect(save.hintTokens).toBe(2 + 2 + 1);
    expect(save.coins).toBe(120 + 20 + 30 + 40 + 0 + 60 + 80 + 120);

    // Consecutive day after day 7 wraps back to day 1.
    expect(loginStatus(save, '2026-12-08')).toEqual({ canClaim: true, day: 1 });
    // Skipping a day resets to day 1.
    expect(loginStatus(save, '2026-12-10')).toEqual({ canClaim: true, day: 1 });
  });
});
