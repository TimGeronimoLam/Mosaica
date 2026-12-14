import type { ColorByCodePuzzle, FillAPixPuzzle, MysteryPuzzle, NonogramPuzzle } from '../types';

/**
 * Playing a puzzle on screen. A game is one value per cell:
 *
 * - UNSET: nothing marked yet;
 * - CROSS: marked as empty (a dot or an ×);
 * - 0 and up: painted with that colour (palette index; 1 = ink in one-colour puzzles),
 *   or, in a mystery portrait, drawn with that shape.
 *
 * Logipix, Labymage, connect the dots and whodunit are played differently and
 * have their own rules in src/lib/games/.
 */
export const UNSET = -1;
export const CROSS = -2;

export type PlayablePuzzle = NonogramPuzzle | FillAPixPuzzle | ColorByCodePuzzle | MysteryPuzzle;

/** Puzzles where each cell has a code to paint with (no picture logic). */
function byCode(p: PlayablePuzzle): p is ColorByCodePuzzle | MysteryPuzzle {
  return p.kind === 'colorByCode' || p.kind === 'mystery';
}

/** The picture the player is working towards: the colour of every cell (0 = empty). */
export function target(p: PlayablePuzzle): number[] {
  return p.kind === 'fillapix' ? p.solution : p.cells;
}

/** Cells handed to the player already solved; they cannot be changed. */
export function givenCells(p: PlayablePuzzle): number[] {
  return byCode(p) ? [] : (p.givens ?? []);
}

/** Cells left blank in a colour-by-code picture or a mystery portrait: there is nothing to paint there. */
function isBlankCell(p: PlayablePuzzle, i: number): boolean {
  return (p.kind === 'colorByCode' && p.blank && p.cells[i] === 0) || (p.kind === 'mystery' && p.cells[i] === 0);
}

export function newGame(p: PlayablePuzzle): number[] {
  const goal = target(p);
  const marks = new Array<number>(p.width * p.height).fill(UNSET);
  for (const i of givenCells(p)) marks[i] = goal[i] === 0 ? CROSS : goal[i];
  return marks;
}

/** What the player has put in a cell, read as "filled with this colour" or empty (0). */
function shown(v: number): number {
  return v > 0 ? v : 0;
}

/** True when every cell agrees with the picture. Empty cells may be left unmarked. */
export function isSolved(p: PlayablePuzzle, marks: number[]): boolean {
  const goal = target(p);
  for (let i = 0; i < goal.length; i++) {
    if (byCode(p)) {
      if (isBlankCell(p, i)) {
        if (marks[i] > 0) return false;
      } else if (marks[i] !== goal[i]) return false;
    } else if (shown(marks[i]) !== goal[i]) return false;
  }
  return true;
}

/** Cells marked with something the picture says is wrong. */
export function mistakes(p: PlayablePuzzle, marks: number[]): number[] {
  const goal = target(p);
  const out: number[] = [];
  for (let i = 0; i < goal.length; i++) {
    const v = marks[i];
    if (v === UNSET) continue;
    if (byCode(p)) {
      if (isBlankCell(p, i) ? v > 0 : v >= 0 && v !== goal[i]) out.push(i);
    } else if (v === CROSS ? goal[i] !== 0 : v !== goal[i]) out.push(i);
  }
  return out;
}

/** Share of the picture revealed: correctly painted cells over cells that need paint. */
export function progress(p: PlayablePuzzle, marks: number[]): number {
  const goal = target(p);
  let need = 0;
  let done = 0;
  for (let i = 0; i < goal.length; i++) {
    if (byCode(p) ? isBlankCell(p, i) : goal[i] === 0) continue;
    need++;
    if (marks[i] === goal[i]) done++;
  }
  return need ? done / need : 1;
}

function runs(values: number[]): { n: number; c: number }[] {
  const out: { n: number; c: number }[] = [];
  let i = 0;
  while (i < values.length) {
    const c = values[i];
    let j = i;
    while (j < values.length && values[j] === c) j++;
    if (c > 0) out.push({ n: j - i, c });
    i = j;
  }
  return out;
}

function sameRuns(a: { n: number; c: number }[], b: { n: number; c: number }[]): boolean {
  return a.length === b.length && a.every((r, k) => r.n === b[k].n && r.c === b[k].c);
}

/** Nonogram rows and columns whose painted cells already match their clues (the clue is greyed out). */
export function satisfiedLines(p: NonogramPuzzle, marks: number[]): { rows: boolean[]; cols: boolean[] } {
  const { width: w, height: h } = p;
  const rows = p.rows.map((clues, y) => sameRuns(runs(Array.from({ length: w }, (_, x) => shown(marks[y * w + x]))), clues));
  const cols = p.cols.map((clues, x) => sameRuns(runs(Array.from({ length: h }, (_, y) => shown(marks[y * w + x]))), clues));
  return { rows, cols };
}

/** Fill-a-Pix clues whose whole 3 × 3 block has been decided (the number is greyed out). */
export function settledClues(p: FillAPixPuzzle, marks: number[]): boolean[] {
  const { width: w, height: h } = p;
  return p.clues.map((c, i) => {
    if (c < 0) return false;
    const x = i % w;
    const y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && marks[ny * w + nx] === UNSET) return false;
      }
    }
    return true;
  });
}

/** What one stroke does: set every cell it crosses to `value`, or clear the cells that hold `value`. */
export interface Stroke {
  mode: 'set' | 'clear';
  value: number;
}

/**
 * The stroke that starts on `cell` with the chosen tool value: starting on a
 * cell that already holds it clears, anything else sets. A drag that starts
 * on a given cell always sets, since a given cell cannot be cleared.
 */
export function startStroke(marks: number[], cell: number, value: number, locked?: Set<number>): Stroke {
  return marks[cell] === value && !locked?.has(cell) ? { mode: 'clear', value } : { mode: 'set', value };
}

/**
 * Apply a stroke to one cell; returns false when the cell does not change.
 * The first cell of a stroke always takes the new value. Dragging on only
 * fills unmarked cells or recolours paint, so a drag of paint never wipes
 * crosses and a drag of crosses never wipes paint. Given cells never change.
 */
export function applyStroke(marks: number[], locked: Set<number>, cell: number, s: Stroke, first = false): boolean {
  if (locked.has(cell)) return false;
  const v = marks[cell];
  if (s.mode === 'clear') {
    if (v !== s.value) return false;
    marks[cell] = UNSET;
    return true;
  }
  if (v === s.value) return false;
  if (!first && v !== UNSET && (v === CROSS || s.value === CROSS)) return false;
  marks[cell] = s.value;
  return true;
}

/** Cells on the straight line from `a` to `b`, locked to `a`'s row or column (whichever `b` is further along). */
export function lineCells(width: number, a: number, b: number, axis: 'row' | 'col' | null): number[] {
  const ax = a % width;
  const ay = Math.floor(a / width);
  const bx = b % width;
  const by = Math.floor(b / width);
  const horizontal = axis ? axis === 'row' : Math.abs(bx - ax) >= Math.abs(by - ay);
  const out: number[] = [];
  if (horizontal) {
    const step = bx >= ax ? 1 : -1;
    for (let x = ax; x !== bx + step; x += step) out.push(ay * width + x);
  } else {
    const step = by >= ay ? 1 : -1;
    for (let y = ay; y !== by + step; y += step) out.push(y * width + ax);
  }
  return out;
}
