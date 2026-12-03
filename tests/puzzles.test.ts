import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../src/data';

const puzzles: Puzzle[] = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/data/puzzles.json'), 'utf8')
);

describe('puzzles.json dataset integrity', () => {
  it('contains 100 contiguously numbered puzzles across 5 difficulty tiers', () => {
    expect(puzzles).toHaveLength(100);
    puzzles.forEach((p, idx) => {
      expect(p.number).toBe(idx + 1);
      expect(p.level).toBe(Math.floor(idx / 20));
    });
  });

  it('ensures every puzzle has valid dimensions, matching clues, and a single closed loop solution', () => {
    for (const p of puzzles) {
      const n = p.size;
      expect(p.clues).toHaveLength(n);
      expect(p.clues.every(row => row.length === n)).toBe(true);
      expect(p.horizontal).toHaveLength(n + 1);
      expect(p.horizontal.every(row => row.length === n)).toBe(true);
      expect(p.vertical).toHaveLength(n);
      expect(p.vertical.every(row => row.length === n + 1)).toBe(true);

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const clue = p.clues[r][c];
          if (clue >= 0) {
            const count =
              p.horizontal[r][c] +
              p.horizontal[r + 1][c] +
              p.vertical[r][c] +
              p.vertical[r][c + 1];
            expect(count, `puzzle #${p.number} clue (${r},${c})`).toBe(clue);
          }
        }
      }

      const adj = new Map<string, string[]>();
      const link = (a: string, b: string) => {
        if (!adj.has(a)) adj.set(a, []);
        if (!adj.has(b)) adj.set(b, []);
        adj.get(a)!.push(b);
        adj.get(b)!.push(a);
      };
      for (let r = 0; r <= n; r++) {
        for (let c = 0; c < n; c++) {
          if (p.horizontal[r][c]) link(`${r},${c}`, `${r},${c + 1}`);
        }
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c <= n; c++) {
          if (p.vertical[r][c]) link(`${r},${c}`, `${r + 1},${c}`);
        }
      }

      expect(adj.size, `puzzle #${p.number} must have loop vertices`).toBeGreaterThan(0);
      for (const [vertex, neighbors] of adj) {
        expect(neighbors.length, `puzzle #${p.number} vertex ${vertex}`).toBe(2);
      }

      const visited = new Set<string>();
      const stack = [adj.keys().next().value!];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        if (visited.has(cur)) continue;
        visited.add(cur);
        for (const next of adj.get(cur)!) {
          if (!visited.has(next)) stack.push(next);
        }
      }
      expect(visited.size, `puzzle #${p.number} must be one connected loop`).toBe(adj.size);
    }
  });
});
