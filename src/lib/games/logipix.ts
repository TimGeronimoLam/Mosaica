import type { LogipixPuzzle } from '../../types';

/**
 * Playing Logipix on screen. The player draws paths from numbered cells;
 * a path is complete when it runs from a number to the same number (and,
 * in colour, the same colour) over exactly that many cells. A 1 is a path
 * of one cell. The state is just the player's paths, as lists of cells.
 */

export interface LogipixClue {
  n: number;
  color: number;
}

export interface LogipixState {
  paths: number[][];
}

/** The number on each cell, or null. */
export function logipixClues(p: LogipixPuzzle): (LogipixClue | null)[] {
  const out: (LogipixClue | null)[] = new Array(p.width * p.height).fill(null);
  for (const path of p.paths) {
    const clue = { n: path.cells.length, color: p.color ? path.color : 0 };
    out[path.cells[0]] = clue;
    out[path.cells[path.cells.length - 1]] = clue;
  }
  return out;
}

const sameClue = (a: LogipixClue | null, b: LogipixClue | null) => !!a && !!b && a.n === b.n && a.color === b.color;

/** A path that joins two matching numbers over exactly that many cells. */
export function isComplete(clues: (LogipixClue | null)[], path: number[]): boolean {
  if (!path.length) return false;
  const a = clues[path[0]];
  const b = clues[path[path.length - 1]];
  return !!a && sameClue(a, b) && path.length === a.n && (a.n === 1 || path[0] !== path[path.length - 1]);
}

const adjacent = (w: number, a: number, b: number) => (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)) || Math.abs(a - b) === w;

/**
 * Path `k` stepped onto `cell`. Going back over the path shortens it.
 * Returns null when the step is not allowed: not next to the path's end,
 * onto another path, past the path's length, or onto a number that does
 * not end it.
 */
export function stepPath(p: LogipixPuzzle, clues: (LogipixClue | null)[], paths: number[][], k: number, cell: number): number[][] | null {
  const path = paths[k];
  const last = path[path.length - 1];
  if (cell === last) return paths;
  const at = path.indexOf(cell);
  const next = paths.slice();
  if (at >= 0) {
    next[k] = path.slice(0, at + 1);
    return next;
  }
  if (!adjacent(p.width, last, cell)) return null;
  if (paths.some((other, j) => j !== k && other.includes(cell))) return null;
  const start = clues[path[0]];
  if (!start || path.length >= start.n) return null;
  const clue = clues[cell];
  const finishing = path.length + 1 === start.n;
  // The last cell must be the matching number; no other number can be crossed.
  if (clue ? !(finishing && sameClue(start, clue)) : finishing) return null;
  next[k] = [...path, cell];
  return next;
}

/** Cells on the way from `a` to `b`, one orthogonal step at a time (for quick drags that skip cells). */
export function stepsBetween(w: number, a: number, b: number): number[] {
  const out: number[] = [];
  let x = a % w;
  let y = Math.floor(a / w);
  const bx = b % w;
  const by = Math.floor(b / w);
  while (x !== bx || y !== by) {
    if (Math.abs(bx - x) >= Math.abs(by - y)) x += Math.sign(bx - x);
    else y += Math.sign(by - y);
    out.push(y * w + x);
  }
  return out;
}

const key = (cells: number[]) => (cells[0] <= cells[cells.length - 1] ? cells : [...cells].reverse()).join(',');

export function logipixSolved(p: LogipixPuzzle, paths: number[][]): boolean {
  const want = new Set(p.paths.map((s) => key(s.cells)));
  const have = new Set(paths.filter((c) => c.length).map(key));
  return want.size === have.size && [...want].every((k) => have.has(k));
}

/** Share of the picture's cells covered by complete paths. */
export function logipixProgress(p: LogipixPuzzle, clues: (LogipixClue | null)[], paths: number[][]): number {
  const total = p.paths.reduce((s, path) => s + path.cells.length, 0);
  const done = paths.filter((c) => isComplete(clues, c)).reduce((s, c) => s + c.length, 0);
  return total ? Math.min(1, done / total) : 1;
}

/** Complete paths that are not part of the answer. */
export function wrongPaths(p: LogipixPuzzle, clues: (LogipixClue | null)[], paths: number[][]): number[] {
  const want = new Set(p.paths.map((s) => key(s.cells)));
  return paths.flatMap((c, i) => (isComplete(clues, c) && !want.has(key(c)) ? [i] : []));
}

export function validLogipixState(p: LogipixPuzzle) {
  const n = p.width * p.height;
  return (s: unknown): s is LogipixState =>
    !!s && typeof s === 'object' && Array.isArray((s as LogipixState).paths) && (s as LogipixState).paths.every((c) => Array.isArray(c) && c.every((v) => Number.isInteger(v) && v >= 0 && v < n));
}
