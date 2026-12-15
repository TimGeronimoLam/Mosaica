import { describe, expect, it } from 'vitest';
import type { DotsPuzzle, LabymagePuzzle, LogipixPuzzle, ModeId, PixelGrid, WhodunitPuzzle } from '../types';
import { defaultSettings, generatePuzzle, MODE_BY_ID } from '../lib/modes';
import { isComplete, logipixClues, logipixProgress, logipixSolved, stepPath, stepsBetween, wrongPaths } from '../lib/games/logipix';
import { mazeEnd, mazeSolved, mazeStart, offRoute, routeTo } from '../lib/games/labymage';
import { dotList, joinedLines } from '../lib/games/dots';
import { clashes, freshWhodunit, misplaced, place, toggleCross, toggleNote, validWhodunitState, whodunitSolved } from '../lib/games/whodunit';

const W = 16;
const H = 12;

function grid(kind: PixelGrid['kind']): PixelGrid {
  const cells = Array.from({ length: W * H }, (_, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    const inside = (x - 8) ** 2 + (y - 6) ** 2 < 22;
    if (kind === 'binary') return inside ? 1 : 0;
    return inside ? 1 + (x > 8 ? 1 : 0) + (y > 6 ? 1 : 0) : 0;
  });
  const palette = kind === 'binary' ? ['#ffffff', '#1d2230'] : ['#ffffff', '#e33b2e', '#2e6fe3', '#2ea35a'];
  return { width: W, height: H, cells, palette, blank: true, kind };
}

function make<P>(mode: ModeId): P {
  const s = defaultSettings(mode, 3);
  return generatePuzzle(mode, grid(MODE_BY_ID[mode].kind(s)), s) as P;
}

describe('Logipix on screen', () => {
  const p = make<LogipixPuzzle>('logipix');
  const clues = logipixClues(p);

  /** Draws `cells` as one stroke, the way a finger would. */
  const draw = (paths: number[][], cells: number[]) => {
    let next = [...paths, [cells[0]]];
    const k = next.length - 1;
    for (const c of cells.slice(1)) {
      const stepped = stepPath(p, clues, next, k, c);
      if (!stepped) return null;
      next = stepped;
    }
    return next;
  };

  it('accepts the answer drawn path by path, and only then calls it solved', () => {
    let paths: number[][] = [];
    for (const [i, s] of p.paths.entries()) {
      expect(logipixSolved(p, paths)).toBe(false);
      const next = draw(paths, i % 2 ? [...s.cells].reverse() : s.cells);
      expect(next).not.toBeNull();
      paths = next!;
      expect(isComplete(clues, paths[paths.length - 1])).toBe(true);
    }
    expect(logipixSolved(p, paths)).toBe(true);
    expect(logipixProgress(p, clues, paths)).toBe(1);
    expect(wrongPaths(p, clues, paths)).toEqual([]);
  });

  it('will not cross another path or overrun the number', () => {
    const long = p.paths.find((s) => s.cells.length >= 3)!;
    let paths = draw([], long.cells)!;
    // No other number next to the drawn path can step onto it.
    let tried = 0;
    for (const c of long.cells) {
      for (const s of clues.flatMap((cl, i) => (cl && !long.cells.includes(i) && stepsBetween(W, i, c).length === 1 ? [i] : []))) {
        expect(stepPath(p, clues, [...paths, [s]], paths.length, c)).toBeNull();
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(0);
    // A path cannot run past its number.
    const full = draw([], long.cells)!;
    const beyond = [long.cells[long.cells.length - 1] + 1, long.cells[long.cells.length - 1] - 1, long.cells[long.cells.length - 1] + W, long.cells[long.cells.length - 1] - W];
    for (const b of beyond) if (b >= 0 && b < W * H && !long.cells.includes(b)) expect(stepPath(p, clues, full, 0, b)).toBeNull();
    // Going back along a path shortens it.
    paths = stepPath(p, clues, paths, 0, long.cells[1])!;
    expect(paths[0]).toEqual(long.cells.slice(0, 2));
  });

  it('steps through the cells a quick drag skips', () => {
    expect(stepsBetween(10, 0, 23)).toEqual([1, 2, 12, 13, 23]);
  });
});

describe('Labymage on screen', () => {
  const p = make<LabymagePuzzle>('labymage');

  it('walks the way out, and reaches the exit', () => {
    let route = [mazeStart(p)];
    for (const c of p.path.slice(1)) {
      const next = routeTo(p, route, c, true, 1);
      expect(next).not.toBeNull();
      route = next!;
    }
    expect(mazeSolved(p, route)).toBe(true);
    expect(offRoute(p, route)).toEqual([]);
  });

  it('jumps along a corridor for a quick swipe, and cuts back when the route is revisited', () => {
    const far = p.path[Math.min(6, p.path.length - 1)];
    const route = routeTo(p, [mazeStart(p)], far)!;
    expect(route).toEqual(p.path.slice(0, route.length));
    expect(routeTo(p, route, route[1])).toEqual(route.slice(0, 2));
  });

  it('never goes through a wall', () => {
    // A cell far away along the corridors cannot be reached in one step.
    expect(routeTo(p, [mazeStart(p)], mazeEnd(p), false, 1)).toBeNull();
  });
});

describe('Connect the dots on screen', () => {
  const p = make<DotsPuzzle>('dots');

  it('numbers the dots one after another', () => {
    const dots = dotList(p);
    expect(dots.length).toBe(p.total);
    expect(dots.map((d) => d.n)).toEqual(dots.map((_, i) => dots[0].n + i));
  });

  it('closes a loop once its last dot is joined', () => {
    const first = p.loops[0].points.length;
    expect(joinedLines(p, first - 1)[0].closed).toBe(false);
    expect(joinedLines(p, first)[0].closed).toBe(true);
    expect(joinedLines(p, p.total).every((l) => l.closed)).toBe(true);
  });
});

describe('Whodunit on screen', () => {
  const p = generatePuzzle('whodunit', grid('palette'), defaultSettings('whodunit', 5)) as WhodunitPuzzle;

  it('is solved once everyone stands on their square', () => {
    let s = freshWhodunit(p);
    p.solution.forEach((c, who) => {
      expect(whodunitSolved(p, s)).toBe(false);
      s = place(s, who, c);
    });
    expect(whodunitSolved(p, s)).toBe(true);
    expect(clashes(p, s)).toEqual([]);
    expect(misplaced(p, s)).toEqual([]);
  });

  it('moves people off a square they are put on, and crosses clear it', () => {
    let s = place(freshWhodunit(p), 0, 0);
    s = place(s, 1, 0);
    expect(s.at[0]).toBe(-1);
    expect(s.at[1]).toBe(0);
    s = toggleCross(s, 0);
    expect(s.at[1]).toBe(-1);
    expect(s.crosses).toEqual([0]);
    s = place(s, 1, 0);
    expect(s.crosses).toEqual([]);
    expect(place(s, 1, 0).at[1]).toBe(-1);
  });

  it('pencils people in and out, and a cross rubs out the square', () => {
    let s = toggleNote(toggleNote(freshWhodunit(p), 1, 3), 2, 3);
    expect(s.notes).toEqual([
      [3, 1],
      [3, 2],
    ]);
    expect(validWhodunitState(p)(s)).toBe(true);
    s = toggleNote(s, 1, 3);
    expect(s.notes).toEqual([[3, 2]]);
    s = toggleCross(s, 3);
    expect(s.notes).toEqual([]);
    s = toggleNote(s, 2, 3);
    expect(s.crosses).toEqual([]);
    // Placing someone keeps the marks, so moving them again doesn't lose the working.
    expect(place(s, 2, 3).notes).toEqual([[3, 2]]);
    expect(validWhodunitState(p)({ ...s, notes: [[3, 99]] })).toBe(false);
    expect(validWhodunitState(p)({ at: s.at, crosses: [] })).toBe(true);
  });

  it('flags people sharing a row', () => {
    const s = place(place(freshWhodunit(p), 0, 0), 1, 1);
    expect(clashes(p, s).sort()).toEqual([0, 1]);
  });
});

describe('Labymage swipes', () => {
  const p = make<LabymagePuzzle>('labymage');

  it('backs out of a side passage a swipe clipped', () => {
    // Find a cell on the way out with a side passage, wander one step in, then carry on.
    const way = new Set(p.path);
    const w = p.width;
    const near = (a: number, b: number) => Math.abs(a - b) === w || (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w));
    for (let i = 1; i < p.path.length - 2; i++) {
      const branch = [...Array(p.width * p.height).keys()].find((c) => !way.has(c) && near(c, p.path[i]) && routeTo(p, p.path.slice(0, i + 1), c, true, 1));
      if (branch === undefined) continue;
      const wandered = routeTo(p, p.path.slice(0, i + 1), branch)!;
      expect(wandered[wandered.length - 1]).toBe(branch);
      expect(routeTo(p, wandered, p.path[i + 2], true)).toEqual(p.path.slice(0, i + 3));
      return;
    }
    throw new Error('no side passage found');
  });

  it('only cuts back to the last stretch while dragging', () => {
    const route = p.path.slice(0, 30);
    const w = p.width;
    const dist = (a: number, b: number) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
    // A cell well back along the route but close as the crow flies is a finger slipping across a wall.
    const slip = route.findIndex((c, i) => i < 25 && dist(c, route[29]) <= 2);
    if (slip >= 0) expect(routeTo(p, route, route[slip], true)).toBeNull();
    expect(routeTo(p, route, route[5])).toEqual(route.slice(0, 6));
    expect(routeTo(p, route, route[28], true)).toEqual(route.slice(0, 29));
  });
});
