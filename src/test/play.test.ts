import { describe, expect, it } from 'vitest';
import type { FillAPixPuzzle, PixelGrid } from '../types';
import { generateNonogram } from '../lib/modes/nonogram';
import { generateColorByCode } from '../lib/modes/colorByCode';
import { generateWhodunit } from '../lib/modes/whodunit';
import { CROSS, UNSET, applyStroke, isSolved, lineCells, mistakes, newGame, progress, satisfiedLines, settledClues, startStroke } from '../lib/play';
import { decodePuzzle, encodePuzzle } from '../lib/share';

const grid: PixelGrid = { width: 3, height: 2, cells: [1, 1, 0, 0, 1, 1], palette: ['#fff', '#000'], blank: true, kind: 'binary' };

describe('playing a nonogram', () => {
  const p = generateNonogram(grid, false);

  it('is solved once the ink cells are filled, crosses or not', () => {
    const marks = newGame(p);
    expect(isSolved(p, marks)).toBe(false);
    [0, 1, 4, 5].forEach((i) => (marks[i] = 1));
    expect(isSolved(p, marks)).toBe(true);
    marks[2] = CROSS;
    expect(isSolved(p, marks)).toBe(true);
    marks[3] = 1;
    expect(isSolved(p, marks)).toBe(false);
    expect(mistakes(p, marks)).toEqual([3]);
  });

  it('greys out lines that match their clues and tracks progress', () => {
    const marks = newGame(p);
    marks[0] = marks[1] = 1;
    const { rows, cols } = satisfiedLines(p, marks);
    expect(rows).toEqual([true, false]);
    expect(cols).toEqual([true, false, false]);
    expect(progress(p, marks)).toBe(0.5);
  });

  it('starts hint cells as given and never lets them change', () => {
    const q = { ...p, givens: [0, 2] };
    const marks = newGame(q);
    expect(marks[0]).toBe(1);
    expect(marks[2]).toBe(CROSS);
    expect(applyStroke(marks, new Set(q.givens), 0, { mode: 'clear', value: 1 }, true)).toBe(false);
  });
});

describe('strokes', () => {
  it('toggles on a tap and keeps crosses under a drag of paint', () => {
    const marks = [UNSET, CROSS, UNSET, 1];
    const locked = new Set<number>();
    const s = startStroke(marks, 0, 1);
    expect(s).toEqual({ mode: 'set', value: 1 });
    applyStroke(marks, locked, 0, s, true);
    applyStroke(marks, locked, 1, s);
    applyStroke(marks, locked, 2, s);
    expect(marks).toEqual([1, CROSS, 1, 1]);
    const clear = startStroke(marks, 3, 1);
    expect(clear.mode).toBe('clear');
    for (const c of [3, 2, 1]) applyStroke(marks, locked, c, clear, c === 3);
    expect(marks).toEqual([1, CROSS, UNSET, UNSET]);
    // A tap overrides whatever is there.
    applyStroke(marks, locked, 1, startStroke(marks, 1, 1), true);
    expect(marks[1]).toBe(1);
  });

  it('draws straight lines along the row or column', () => {
    expect(lineCells(5, 6, 9, null)).toEqual([6, 7, 8, 9]);
    expect(lineCells(5, 6, 21, null)).toEqual([6, 11, 16, 21]);
    expect(lineCells(5, 8, 6, 'row')).toEqual([8, 7, 6]);
  });
});

describe('fill-a-pix and colour by code', () => {
  it('settles a clue once its whole block is decided', () => {
    const p: FillAPixPuzzle = { kind: 'fillapix', width: 2, height: 2, clues: [2, -1, -1, -1], solution: [1, 0, 0, 1], givens: [] };
    const marks = [1, CROSS, CROSS, UNSET];
    expect(settledClues(p, marks)[0]).toBe(false);
    marks[3] = 1;
    expect(settledClues(p, marks)[0]).toBe(true);
    expect(isSolved(p, marks)).toBe(true);
  });

  it('needs every coloured cell painted, and nothing painted on the blank ones', () => {
    const p = generateColorByCode({ width: 2, height: 1, cells: [0, 2], palette: ['#fff', '#f00', '#00f'], blank: true, kind: 'palette' }, 'number', 'add', 1);
    const marks = newGame(p);
    marks[1] = 2;
    expect(isSolved(p, marks)).toBe(true);
    marks[0] = 1;
    expect(isSolved(p, marks)).toBe(false);
    expect(mistakes(p, marks)).toEqual([0]);
  });
});

describe('share links', () => {
  it('round-trips a puzzle through the compressed link payload', async () => {
    const p = generateNonogram(grid, true, true);
    const code = await encodePuzzle({ title: 'Tiny', mode: 'colorNonogram', puzzle: p });
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodePuzzle(code)).toEqual({ title: 'Tiny', mode: 'colorNonogram', puzzle: p });
  });

  it('rejects a damaged link', async () => {
    await expect(decodePuzzle('not-a-real-link')).rejects.toThrow();
  });

  it('leaves whodunit portraits out of the link but keeps the case', async () => {
    const photo = 'data:image/jpeg;base64,' + 'A'.repeat(20_000);
    const puzzle = generateWhodunit({ size: 5, difficulty: 'normal', seed: 4, people: [{ name: 'Ada', photo }, { name: 'Bo', photo }] });
    const code = await encodePuzzle({ title: 'Case', mode: 'whodunit', puzzle });
    expect(code.length).toBeLessThan(4000);
    const back = await decodePuzzle(code);
    if (back.puzzle.kind !== 'whodunit') throw new Error('kind');
    expect(back.puzzle.people.map((x) => x.name)).toEqual(puzzle.people.map((x) => x.name));
    expect(back.puzzle.people.every((x) => !x.photo)).toBe(true);
    expect(back.puzzle.solution).toEqual(puzzle.solution);
  });
});
