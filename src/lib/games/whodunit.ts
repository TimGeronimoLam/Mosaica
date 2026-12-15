import type { WhodunitPuzzle } from '../../types';

/**
 * Solving a whodunit on screen: the player puts each person on a square of
 * the floor plan and may cross out squares where nobody can be.
 */

export interface WhodunitState {
  /** Square of each person, or -1 while they are still off the plan. */
  at: number[];
  crosses: number[];
  /** Pencil marks: [square, person] for "this person could be here". Older saves have none. */
  notes?: [number, number][];
}

export const freshWhodunit = (p: WhodunitPuzzle): WhodunitState => ({ at: p.people.map(() => -1), crosses: [] });

/**
 * Put `who` on `cell`. Putting someone where they already stand takes them
 * off; anyone else standing there goes back off the plan. A cross on the
 * square is cleared.
 */
export function place(s: WhodunitState, who: number, cell: number): WhodunitState {
  const at = s.at.map((c, i) => (i === who ? (c === cell ? -1 : cell) : c === cell ? -1 : c));
  return { ...s, at, crosses: s.crosses.filter((c) => c !== cell) };
}

/** Cross a square out, or clear its cross. A person standing there is taken off. */
export function toggleCross(s: WhodunitState, cell: number): WhodunitState {
  if (s.crosses.includes(cell)) return { ...s, crosses: s.crosses.filter((c) => c !== cell) };
  // Nobody can be on a crossed-out square, so its pencil marks go too.
  return { at: s.at.map((c) => (c === cell ? -1 : c)), crosses: [...s.crosses, cell], notes: (s.notes ?? []).filter(([c]) => c !== cell) };
}

/** Pencil `who` in on `cell`, or rub the mark out. A cross on the square is cleared. */
export function toggleNote(s: WhodunitState, who: number, cell: number): WhodunitState {
  const notes = s.notes ?? [];
  const has = notes.some(([c, w]) => c === cell && w === who);
  return {
    ...s,
    crosses: s.crosses.filter((c) => c !== cell),
    notes: has ? notes.filter(([c, w]) => !(c === cell && w === who)) : [...notes, [cell, who]],
  };
}

export const whodunitSolved = (p: WhodunitPuzzle, s: WhodunitState) => s.at.length === p.solution.length && s.at.every((c, i) => c === p.solution[i]);

/** People put on a square they were not on. */
export const misplaced = (p: WhodunitPuzzle, s: WhodunitState) => s.at.flatMap((c, i) => (c >= 0 && c !== p.solution[i] ? [i] : []));

/** Squares that share a row or column with someone else: the rules allow one person per row and per column. */
export function clashes(p: WhodunitPuzzle, s: WhodunitState): number[] {
  const n = p.width;
  const out = new Set<number>();
  const placed = s.at.filter((c) => c >= 0);
  for (const a of placed) {
    for (const b of placed) {
      if (a !== b && (a % n === b % n || Math.floor(a / n) === Math.floor(b / n))) out.add(a);
    }
  }
  return [...out];
}

export function validWhodunitState(p: WhodunitPuzzle) {
  const cells = p.width * p.height;
  const ok = (v: unknown) => Number.isInteger(v) && (v as number) >= -1 && (v as number) < cells;
  return (s: unknown): s is WhodunitState => {
    const st = s as WhodunitState;
    const note = (v: unknown) => Array.isArray(v) && v.length === 2 && ok(v[0]) && v[0] >= 0 && Number.isInteger(v[1]) && v[1] >= 0 && v[1] < p.people.length;
    return (
      !!st &&
      Array.isArray(st.at) &&
      st.at.length === p.people.length &&
      st.at.every(ok) &&
      Array.isArray(st.crosses) &&
      st.crosses.every(ok) &&
      (st.notes === undefined || (Array.isArray(st.notes) && st.notes.every(note)))
    );
  };
}
