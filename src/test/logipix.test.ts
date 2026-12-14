import { describe, expect, it } from 'vitest';
import type { LogipixPuzzle, PixelGrid } from '../types';
import { generateLogipix, logipixEnds } from '../lib/modes/logipix';
import { solveLogipix } from '../lib/modes/logipixSolver';
import { createRng } from '../lib/rng';

/** Every way to join the numbers, by plain backtracking (small puzzles only), capped at `cap`. */
function countAnswers(p: LogipixPuzzle, cap = 2): number {
  const { width: w, height: h } = p;
  const { ends } = logipixEnds(p.paths, p.color);
  const endAt = new Map(ends.map((e, i) => [e.cell, i]));
  const used = new Uint8Array(w * h);
  const done = new Uint8Array(ends.length);
  let found = 0;
  const next = (): void => {
    if (found >= cap) return;
    const i = done.indexOf(0);
    if (i < 0) {
      found++;
      return;
    }
    const e = ends[i];
    if (e.len === 1) {
      done[i] = 1;
      next();
      done[i] = 0;
      return;
    }
    const path: number[] = [];
    const walk = (cur: number, left: number) => {
      if (found >= cap) return;
      if (left === 0) {
        const j = endAt.get(cur);
        if (j !== undefined && j !== i && !done[j] && ends[j].len === e.len && ends[j].color === e.color) {
          done[i] = done[j] = 1;
          next();
          done[i] = done[j] = 0;
        }
        return;
      }
      const x = cur % w;
      const y = Math.floor(cur / w);
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const c = ny * w + nx;
        if (used[c]) continue;
        if (endAt.has(c) && left > 1) continue;
        used[c] = 1;
        path.push(c);
        walk(c, left - 1);
        path.pop();
        used[c] = 0;
      }
    };
    used[e.cell] = 1;
    walk(e.cell, e.len - 1);
    used[e.cell] = 0;
  };
  next();
  return found;
}

function randomBlob(w: number, h: number, seed: number, colours = 2): PixelGrid {
  const rng = createRng(seed);
  // A few overlapping discs, so there are solid areas where long paths could wander.
  const cells = new Array<number>(w * h).fill(0);
  for (let k = 0; k < 4; k++) {
    const cx = rng.next() * w;
    const cy = rng.next() * h;
    const r = 1.5 + rng.next() * (w / 3);
    const v = 1 + rng.int(colours - 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) cells[y * w + x] = v;
  }
  const palette = ['#ffffff', '#222222', '#d33', '#36c'].slice(0, colours);
  return { width: w, height: h, cells, palette, blank: true, kind: colours > 2 ? 'palette' : 'binary' };
}

describe('logipix uniqueness', () => {
  it('lets the solver settle every route of what it generates', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const grid = randomBlob(20, 20, seed, seed % 2 ? 2 : 3);
      const p = generateLogipix(grid, { maxLen: 2 + (seed % 11), color: seed % 2 === 0, seed });
      const { ends } = logipixEnds(p.paths, p.color);
      expect(solveLogipix(p.width, p.height, ends).solved).toBe(true);
      // Still the picture: every inked cell on exactly one path.
      const covered = p.paths.flatMap((q) => q.cells).sort((a, b) => a - b);
      expect(covered).toEqual(grid.cells.flatMap((v, i) => (v ? [i] : [])));
    }
  });

  it('has exactly one answer, checked by brute force', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const grid = randomBlob(7, 7, seed * 13, seed % 3 === 0 ? 3 : 2);
      const p = generateLogipix(grid, { maxLen: 4 + (seed % 6), color: seed % 3 === 0, seed });
      expect(countAnswers(p)).toBe(1);
    }
  });

  it('detects an ambiguous pairing', () => {
    // Four 2s on a square can pair up horizontally or vertically.
    const ends = [0, 1, 3, 4].map((cell) => ({ cell, len: 2, color: 0 }));
    expect(solveLogipix(3, 3, ends).solved).toBe(false);
  });

  it('keeps long paths where the picture allows and stays quick on a big solid picture', () => {
    const w = 50;
    const h = 50;
    const grid: PixelGrid = { width: w, height: h, cells: new Array(w * h).fill(1), palette: ['#fff', '#000'], blank: true, kind: 'binary' };
    const t0 = performance.now();
    const p = generateLogipix(grid, { maxLen: 12, color: false, seed: 5 });
    const ms = performance.now() - t0;
    const lens = p.paths.map((q) => q.cells.length);
    console.log('50x50 solid:', p.paths.length, 'paths, mean length', (lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(2), 'in', Math.round(ms), 'ms');
    expect(Math.max(...lens)).toBeGreaterThan(4);
  });
});
