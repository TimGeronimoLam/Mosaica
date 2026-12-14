import type { DotsPuzzle } from '../../types';

/** Connect the dots on screen: the state is how many dots are joined so far. */

export interface Dot {
  x: number;
  y: number;
  /** The number printed next to it. */
  n: number;
  loop: number;
  /** The last dot of its loop: reaching it closes the loop. */
  closes: boolean;
}

export function dotList(p: DotsPuzzle): Dot[] {
  return p.loops
    .flatMap((loop, li) => loop.points.map(([x, y], i) => ({ x, y, n: loop.start + i, loop: li, closes: i === loop.points.length - 1 })))
    .sort((a, b) => a.n - b.n);
}

/**
 * The lines drawn once `joined` dots are connected, as point lists: one per
 * loop that has begun, closed when the loop is done.
 */
export function joinedLines(p: DotsPuzzle, joined: number): { points: [number, number][]; closed: boolean }[] {
  const out: { points: [number, number][]; closed: boolean }[] = [];
  let left = joined;
  for (const loop of p.loops) {
    if (left <= 0) break;
    const take = Math.min(left, loop.points.length);
    out.push({ points: loop.points.slice(0, take), closed: take === loop.points.length });
    left -= take;
  }
  return out;
}

export const validDots = (p: DotsPuzzle) => (s: unknown): s is number => Number.isInteger(s) && (s as number) >= 0 && (s as number) <= dotList(p).length;
