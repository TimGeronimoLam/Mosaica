import { describe, expect, it } from 'vitest';
import type { ModeId, PixelGrid, WhodunitObjectKind } from '../types';
import { MODES, defaultSettings, generatePuzzle } from '../lib/modes';
import { decodePuzzle, encodePuzzle, validPuzzle } from '../lib/share';

const W = 16;
const H = 12;

function grid(kind: PixelGrid['kind']): PixelGrid {
  const cells = Array.from({ length: W * H }, (_, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    const inside = (x - 8) ** 2 + (y - 6) ** 2 < 22;
    if (kind === 'mystery') return (x * 3 + y) % 10;
    if (kind === 'binary') return inside ? 1 : 0;
    return inside ? 1 + (x > 8 ? 1 : 0) + (y > 6 ? 1 : 0) : 0;
  });
  const palette = kind === 'binary' ? ['#ffffff', '#1d2230'] : ['#ffffff', '#e33b2e', '#2e6fe3', '#2ea35a'];
  return { width: W, height: H, cells, palette, blank: true, kind };
}

/** Encodes a raw payload the way a hand-made or damaged link would carry it. */
async function rawCode(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const piped = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const out = new Uint8Array(await new Response(piped).arrayBuffer());
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('share link validation', () => {
  for (const def of MODES) {
    it(`accepts what the ${def.id} generator makes, and round-trips it`, async () => {
      const s = defaultSettings(def.id as ModeId, 7);
      const puzzle = generatePuzzle(def.id as ModeId, grid(def.kind(s)), s);
      expect(validPuzzle(puzzle)).toBe(true);
      const back = await decodePuzzle(await encodePuzzle({ title: 't', mode: def.id as ModeId, puzzle }));
      expect(back.puzzle.kind).toBe(puzzle.kind);
    });
  }

  it('rejects payloads that would crash the views', async () => {
    const bad: unknown[] = [
      { v: 1, t: '', m: 'nonogram', p: { kind: 'nonogram', width: 3, height: 3 } },
      { v: 1, t: '', m: 'nonogram', p: { kind: 'nonogram', width: 2.5, height: 3, color: false, palette: ['#fff', '#000'], cells: [], rows: [], cols: [] } },
      { v: 1, t: '', m: 'constructor', p: { kind: 'mystery', width: 1, height: 1, cells: [0] } },
      { v: 1, t: '', m: 'mystery', p: { kind: 'mystery', width: 100000, height: 100000, cells: [] } },
      { v: 1, t: '', m: 'fillapix', p: { kind: 'fillapix', width: 2, height: 1, clues: [-1, 1], solution: [0, 1], givens: [5] } },
      { v: 1, t: '', m: 'colorByCode', p: { kind: 'colorByCode', width: 1, height: 1, cells: [3], labels: [], palette: ['#fff'], legend: [], blank: true } },
    ];
    for (const payload of bad) await expect(decodePuzzle(await rawCode(payload))).rejects.toThrow();
    // A well-formed hand-made one still works.
    const ok = await rawCode({ v: 1, t: 'x', m: 'mystery', p: { kind: 'mystery', width: 2, height: 1, cells: [0, 9] } });
    await expect(decodePuzzle(ok)).resolves.toMatchObject({ title: 'x', mode: 'mystery' });
  });

  it('accepts any furniture from the collection in a whodunit, and nothing else', () => {
    const s = { ...defaultSettings('whodunit', 7), whodunitItems: ['piano', 'toilet', 'grill', 'catTree'] as WhodunitObjectKind[] };
    const p = generatePuzzle('whodunit', grid(MODES.find((m) => m.id === 'whodunit')!.kind(s)), s);
    expect(validPuzzle(p)).toBe(true);
    if (p.kind !== 'whodunit') throw new Error('not a whodunit');
    expect(validPuzzle({ ...p, objects: [...p.objects, { kind: 'hammock', cells: [0] }] })).toBe(false);
    expect(validPuzzle({ ...p, objects: [...p.objects, { kind: 'toString', cells: [0] }] })).toBe(false);
    expect(validPuzzle({ ...p, clues: [...p.clues, { type: 'beside', who: 0, object: 'hammock' }] })).toBe(false);
    expect(validPuzzle({ ...p, roomKinds: ['kitchen', 'dungeon'] })).toBe(false);
  });
});
