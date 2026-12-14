import type { LabymagePuzzle } from '../../types';

/**
 * Walking a Labymage maze on screen. The state is the route from the
 * entrance: a list of cells, each next to the one before through an open
 * wall. Going back onto the route cuts it there, so it never loops.
 */

const STEPS = [
  { bit: 1, dx: 0, dy: -1 },
  { bit: 2, dx: 1, dy: 0 },
  { bit: 4, dx: 0, dy: 1 },
  { bit: 8, dx: -1, dy: 0 },
];

export const mazeStart = (p: LabymagePuzzle) => p.entrance?.cell ?? p.path[0];
export const mazeEnd = (p: LabymagePuzzle) => p.path[p.path.length - 1];

function exits(p: LabymagePuzzle, c: number): number[] {
  const x = c % p.width;
  const y = Math.floor(c / p.width);
  const out: number[] = [];
  for (const s of STEPS) {
    const nx = x + s.dx;
    const ny = y + s.dy;
    if (p.open[c] & s.bit && nx >= 0 && ny >= 0 && nx < p.width && ny < p.height) out.push(ny * p.width + nx);
  }
  return out;
}

/** The shortest way from `from` to `cell` along corridors, avoiding `blocked`, in at most `reach` steps (excluding `from`). */
function shortest(p: LabymagePuzzle, from: number, cell: number, blocked: Set<number>, reach: number): number[] | null {
  const prev = new Map<number, number>([[from, -1]]);
  let frontier = [from];
  for (let d = 0; d < reach && frontier.length; d++) {
    const next: number[] = [];
    for (const c of frontier) {
      for (const n of exits(p, c)) {
        if (prev.has(n) || blocked.has(n)) continue;
        prev.set(n, c);
        if (n === cell) {
          const way: number[] = [];
          for (let k = n; k !== from; k = prev.get(k)!) way.push(k);
          return way.reverse();
        }
        next.push(n);
      }
    }
    frontier = next;
  }
  return null;
}

/**
 * The route taken on to `cell`: cut back if the route already passes
 * there, otherwise extended along the corridors by the shortest way. A
 * quick swipe skips cells, so a few steps are filled in; but a cell just
 * across a wall that only a long way round reaches is not where the
 * player meant to go, so the way may be at most about twice as long as
 * the straight distance (and never more than `reach` steps). If a swipe
 * clipped a side passage, the route backs out of it: the way may also
 * start a few cells back. Going back onto the route cuts it there; while
 * dragging (`dragging`), by the same rule of at most about twice the
 * straight distance, since a route that winds back past itself would
 * otherwise be cut by a finger crossing a wall. Returns null if `cell`
 * cannot be reached.
 */
export function routeTo(p: LabymagePuzzle, route: number[], cell: number, dragging = false, reach = 24): number[] | null {
  const w = p.width;
  const end = route[route.length - 1];
  const at = route.indexOf(cell);
  if (at >= 0) {
    const dist = Math.abs((end % w) - (cell % w)) + Math.abs(Math.floor(end / w) - Math.floor(cell / w));
    return !dragging || route.length - 1 - at <= 2 * dist + 2 ? route.slice(0, at + 1) : null;
  }
  const blocked = new Set(route);
  for (let j = route.length - 1; j >= Math.max(0, route.length - 1 - 10); j--) {
    const from = route[j];
    const dist = Math.abs((from % w) - (cell % w)) + Math.abs(Math.floor(from / w) - Math.floor(cell / w));
    // Cells after j are given up, so the way may pass through them.
    if (j < route.length - 1) blocked.delete(route[j + 1]);
    const way = shortest(p, from, cell, blocked, Math.min(reach, 2 * dist + 2));
    if (way) return [...route.slice(0, j + 1), ...way];
  }
  return null;
}

export const mazeSolved = (p: LabymagePuzzle, route: number[]) => route[route.length - 1] === mazeEnd(p);

/** Cells of the route that are off the way out. */
export function offRoute(p: LabymagePuzzle, route: number[]): number[] {
  const way = new Set(p.path);
  return route.filter((c) => !way.has(c));
}

export function validRoute(p: LabymagePuzzle) {
  const n = p.width * p.height;
  return (s: unknown): s is number[] => Array.isArray(s) && s.length > 0 && s[0] === mazeStart(p) && s.every((v) => Number.isInteger(v) && v >= 0 && v < n);
}
