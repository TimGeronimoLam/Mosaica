import { describe, expect, it } from 'vitest';
import type { PixelGrid } from '../types';
import { generateNonogram } from '../lib/modes/nonogram';
import { analyzeNonogram, lineSolve } from '../lib/modes/nonogramSolver';
import { createRng } from '../lib/rng';

function binaryGrid(rows: string[]): PixelGrid {
  const width = rows[0].length;
  const height = rows.length;
  const cells = rows.join('').split('').map((c) => (c === '#' ? 1 : 0));
  return { width, height, cells, palette: ['#ffffff', '#000000'], blank: true, kind: 'binary' };
}

// A 30 × 43 portrait whose thin right-hand sliver can shift one column
// without changing a single clue.
const PORTRAIT = [
  '.......###########............',
  '.......#############..........',
  '.......####..########.........',
  '.....###.....##...##..........',
  '.....####...###.#.............',
  '......#############...........',
  '....################..........',
  '.....###############..........',
  '.....###......................',
  '.....##.......................',
  '......................##......',
  '.......................##.....',
  '........................#.....',
  '...##...................##....',
  '...##..................###....',
  '..###..................###....',
  '..##...........####....###....',
  '...##.......######.....###....',
  '...######..########....###....',
  '...######..##########..##.....',
  '...######....#####.##..####...',
  '...######.....####......##....',
  '...#####........##.......##...',
  '...######................##...',
  '...####.#.....................',
  '...###..................##....',
  '....##..................##....',
  '....##..#.....................',
  '.....##.#####.................',
  '.....########.................',
  '......#######.................',
  '......########................',
  '......########................',
  '.......########...............',
  '.......#####..#...............',
  '........######................',
  '.......#######................',
  '......######.......#..........',
  '.....#####.......###...##.....',
  '....######....#####....##.....',
  '...################...###.....',
  '.#################..#####.....',
  '##################.#######....',
];

describe('nonogram solver', () => {
  it('reports a picture that line logic fully determines as unique', () => {
    const g = binaryGrid(['###.#', '#.#..', '###.#', '....#', '#####']);
    const a = analyzeNonogram(generateNonogram(g, false));
    expect(a.status).toBe('unique');
    expect(a.unknown).toEqual([]);
  });

  it('spots the checkerboard ambiguity', () => {
    const g = binaryGrid(['#.', '.#']);
    const a = analyzeNonogram(generateNonogram(g, false));
    expect(a.status).toBe('ambiguous');
    expect(a.ambiguous).toEqual([0, 1, 2, 3]);
  });

  it('finds the shifting sliver in a real portrait', () => {
    const a = analyzeNonogram(generateNonogram(binaryGrid(PORTRAIT), false), { budgetMs: 5000 });
    expect(a.status).toBe('ambiguous');
    expect(a.unknown.length).toBe(22);
    const w = 30;
    const cells = a.ambiguous.map((i) => [Math.floor(i / w) + 1, (i % w) + 1]);
    expect(cells).toEqual([
      [11, 23], [11, 25],
      [21, 23], [21, 27],
      [22, 25], [22, 27],
      [23, 25], [23, 27],
      [24, 25], [24, 27],
      [26, 25], [26, 27],
      [27, 25], [27, 27],
    ]);
  });

  it('handles colour clues: runs of different colours may touch', () => {
    const g: PixelGrid = {
      width: 3,
      height: 2,
      cells: [1, 2, 0, 0, 2, 1],
      palette: ['#fff', '#f00', '#00f'],
      blank: true,
      kind: 'palette',
    };
    const a = analyzeNonogram(generateNonogram(g, true));
    expect(a.status).toBe('unique');
  });

  it('colour puzzle with a genuine ambiguity', () => {
    // A red checkerboard in the corner next to a blue edge: the two red cells can swap.
    const g: PixelGrid = { width: 3, height: 3, cells: [1, 0, 2, 0, 1, 2, 2, 2, 2], palette: ['#fff', '#f00', '#00f'], blank: true, kind: 'palette' };
    const a = analyzeNonogram(generateNonogram(g, true));
    expect(a.status).toBe('ambiguous');
    expect(a.ambiguous).toEqual([0, 1, 3, 4]);
  });
});

/** Every picture with the same clues, found by plain backtracking over rows (small grids only). */
function allSolutions(p: ReturnType<typeof generateNonogram>, cap = 3): number[][] {
  const { width: w, height: h, colours } = { ...p, colours: p.palette.length };
  const rowsOk = (cells: number[], clues: { n: number; c: number }[]) => {
    const got: { n: number; c: number }[] = [];
    for (let i = 0; i < cells.length; ) {
      let j = i;
      while (j < cells.length && cells[j] === cells[i]) j++;
      if (cells[i] !== 0) got.push({ n: j - i, c: cells[i] });
      i = j;
    }
    return JSON.stringify(got) === JSON.stringify(clues);
  };
  const lines: number[][][] = p.rows.map((clues) => {
    const out: number[][] = [];
    const cur: number[] = [];
    const go = (i: number) => {
      if (i === w) {
        if (rowsOk(cur, clues)) out.push(cur.slice());
        return;
      }
      for (let v = 0; v < colours; v++) {
        cur[i] = v;
        go(i + 1);
      }
    };
    go(0);
    return out;
  });
  const found: number[][] = [];
  const pick: number[][] = [];
  const go = (y: number) => {
    if (found.length >= cap) return;
    if (y === h) {
      const cells = pick.flat();
      const colsOk = p.cols.every((clues, x) => rowsOk(Array.from({ length: h }, (_, yy) => cells[yy * w + x]), clues));
      const givensOk = (p.givens ?? []).every((c) => cells[c] === p.cells[c]);
      if (colsOk && givensOk) found.push(cells);
      return;
    }
    for (const line of lines[y]) {
      pick[y] = line;
      go(y + 1);
    }
  };
  go(0);
  return found;
}

describe('hint cells', () => {
  it('leaves a puzzle that logic already solves alone', () => {
    const g = binaryGrid(['###.#', '#.#..', '###.#', '....#', '#####']);
    expect(generateNonogram(g, false, true).givens).toBeUndefined();
  });

  it('settles the checkerboard with one hint', () => {
    const p = generateNonogram(binaryGrid(['#.', '.#']), false, true);
    expect(p.givens).toHaveLength(1);
    expect(analyzeNonogram(p).status).toBe('unique');
    expect(allSolutions(p)).toHaveLength(1);
  });

  it('makes the portrait solvable by logic with a handful of hints', () => {
    const p = generateNonogram(binaryGrid(PORTRAIT), false, true);
    expect(p.givens!.length).toBeGreaterThan(0);
    expect(p.givens!.length).toBeLessThanOrEqual(8);
    const g = lineSolve(p)!;
    expect(Array.from(g)).toEqual(p.cells);
  });

  it('gives random pictures, one-colour and colour, exactly one answer', () => {
    const rng = createRng(7);
    for (let k = 0; k < 40; k++) {
      const w = 4 + rng.int(2);
      const h = 4 + rng.int(2);
      const colours = k % 2 ? 3 : 2;
      const cells = Array.from({ length: w * h }, () => (rng.next() < 0.45 ? 0 : 1 + rng.int(colours - 1)));
      const grid: PixelGrid = { width: w, height: h, cells, palette: ['#fff', '#000', '#f00'].slice(0, colours), blank: true, kind: colours > 2 ? 'palette' : 'binary' };
      const p = generateNonogram(grid, colours > 2, true);
      expect(Array.from(lineSolve(p)!)).toEqual(cells);
      const sols = allSolutions(p);
      expect(sols).toHaveLength(1);
      expect(sols[0]).toEqual(cells);
    }
  });

  it('stays quick on a large noisy picture', () => {
    const rng = createRng(3);
    const w = 80;
    const h = 80;
    const cells = Array.from({ length: w * h }, () => (rng.next() < 0.5 ? 1 : 0));
    const t0 = performance.now();
    const p = generateNonogram({ width: w, height: h, cells, palette: ['#fff', '#000'], blank: true, kind: 'binary' }, false, true);
    const ms = performance.now() - t0;
    console.log('80x80 noise:', p.givens?.length, 'hints in', Math.round(ms), 'ms');
    expect(Array.from(lineSolve(p)!)).toEqual(cells);
  });
});
