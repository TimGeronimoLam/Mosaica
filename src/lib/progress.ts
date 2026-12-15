/**
 * What has been solved on this device: for each saved mosaic, the best time
 * and a fingerprint of the puzzle it was for, so editing a puzzle afterwards
 * makes it unsolved again.
 */

/** A short, stable fingerprint of any JSON value, so saved progress is never applied to a changed puzzle. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + text.length.toString(36);
}

interface Solved {
  fp: string;
  /** Best time in seconds. */
  best: number;
}

const key = (id: string) => `mosaica.solved.${id}`;

function read(id: string): Solved | null {
  try {
    const v = JSON.parse(localStorage.getItem(key(id)) ?? 'null') as Solved | null;
    return v && typeof v.fp === 'string' && typeof v.best === 'number' ? v : null;
  } catch {
    return null;
  }
}

export function recordSolved(id: string, puzzle: unknown, seconds: number): void {
  const fp = fingerprint(puzzle);
  const old = read(id);
  const best = old && old.fp === fp ? Math.min(old.best, seconds) : seconds;
  try {
    localStorage.setItem(key(id), JSON.stringify({ fp, best } satisfies Solved));
  } catch {
    // Storage full or blocked: the badge is a nicety.
  }
}

/** The best time for this puzzle, or null if it has not been solved as it is now. */
export function bestTime(id: string, puzzle: unknown): number | null {
  const v = read(id);
  return v && v.fp === fingerprint(puzzle) ? v.best : null;
}

export function forgetSolved(id: string): void {
  localStorage.removeItem(key(id));
}
