import { beforeEach, expect, it } from 'vitest';
import { bestTime, forgetSolved, recordSolved } from '../lib/progress';

beforeEach(() => {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;
});

it('keeps the best time of a puzzle, and forgets it when the puzzle changes', () => {
  const puzzle = { kind: 'nonogram', cells: [1, 0, 1] };
  expect(bestTime('a', puzzle)).toBeNull();
  recordSolved('a', puzzle, 90);
  recordSolved('a', puzzle, 120);
  expect(bestTime('a', puzzle)).toBe(90);
  recordSolved('a', puzzle, 60);
  expect(bestTime('a', puzzle)).toBe(60);
  // Edited afterwards: not solved as it is now.
  expect(bestTime('a', { ...puzzle, cells: [1, 1, 1] })).toBeNull();
  recordSolved('a', { ...puzzle, cells: [1, 1, 1] }, 200);
  expect(bestTime('a', { ...puzzle, cells: [1, 1, 1] })).toBe(200);
  forgetSolved('a');
  expect(bestTime('a', puzzle)).toBeNull();
});
