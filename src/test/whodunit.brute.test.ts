import { it } from 'vitest';
import { blocksCell, generateWhodunit } from '../lib/modes/whodunit';
import { DEFAULT_ITEMS, randomItems } from '../lib/modes/whodunitItems';
import { createRng } from '../lib/rng';
import type { WhodunitClue, WhodunitPuzzle } from '../types';

/** Independent check: try every placement and test every statement literally, as the rules text states it. */
function holds(p: WhodunitPuzzle, at: number[], c: WhodunitClue): boolean {
  const n = p.width;
  const room = (who: number) => p.rooms[at[who]];
  const objAt = (cell: number) => p.objects.find((o) => o.cells.includes(cell))?.kind ?? null;
  switch (c.type) {
    case 'room': return room(c.who) === c.room;
    case 'notRoom': return room(c.who) !== c.room;
    case 'on': return objAt(at[c.who]) === c.object;
    case 'beside': {
      const cell = at[c.who];
      const x = cell % n, y = Math.floor(cell / n);
      const nb = [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b]) => a>=0&&b>=0&&a<n&&b<n).map(([a,b]) => b*n+a);
      return nb.some((d) => p.rooms[d] === p.rooms[cell] && objAt(d) === c.object && objAt(cell) !== c.object);
    }
    case 'alone': return at.every((o, j) => j === c.who || p.rooms[o] !== room(c.who));
    case 'sameRoom': return room(c.who) === room(c.other);
    case 'apart': return room(c.who) !== room(c.other);
    case 'dir': {
      const a = at[c.who], b = at[c.other];
      return c.dir === 'N' ? (a / n | 0) < (b / n | 0) : c.dir === 'S' ? (a / n | 0) > (b / n | 0) : c.dir === 'W' ? a % n < b % n : a % n > b % n;
    }
  }
}

function brute(p: WhodunitPuzzle, cap = 3): number[][] {
  const n = p.width;
  const blocked = new Set(p.objects.filter((o) => blocksCell(o.kind)).flatMap((o) => o.cells));
  const at: number[] = [];
  const out: number[][] = [];
  const rows = new Set<number>(), cols = new Set<number>();
  const go = (who: number) => {
    if (out.length >= cap) return;
    if (who === n) {
      if (p.clues.every((c) => holds(p, at, c))) out.push(at.slice());
      return;
    }
    for (let cell = 0; cell < n * n; cell++) {
      const x = cell % n, y = Math.floor(cell / n);
      if (blocked.has(cell) || rows.has(y) || cols.has(x)) continue;
      at[who] = cell; rows.add(y); cols.add(x);
      // prune with clues whose people are all placed
      if (p.clues.every((c) => (c.type === 'sameRoom' || c.type === 'apart' || c.type === 'dir' ? Math.max(c.who, c.other) > who : c.type === 'alone' ? true : c.who > who) || holds(p, at, c))) go(who + 1);
      rows.delete(y); cols.delete(x);
    }
    at.length = who;
  };
  go(0);
  return out;
}

it('has one answer from the statements alone, without assuming the victim had company', () => {
  const bad: string[] = [];
  for (const size of [5, 6]) for (let seed = 1; seed <= 25; seed++) for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    const p = generateWhodunit({ size, seed, difficulty });
    const sols = brute(p);
    if (sols.length !== 1) bad.push(`${size}/${seed}/${difficulty}: ${sols.length} ${JSON.stringify(sols)} sol=${JSON.stringify(p.solution)}`);
  }
  if (bad.length) throw new Error(bad.length + '\n' + bad.slice(0, 10).join('\n'));
}, 600_000);

it('has one answer with other furniture too', () => {
  const bad: string[] = [];
  for (const size of [5, 6]) for (let seed = 1; seed <= 12; seed++) for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    const items = seed % 2 ? DEFAULT_ITEMS : randomItems(createRng(seed * 101 + size).next);
    const p = generateWhodunit({ size, seed, difficulty, items });
    const sols = brute(p);
    if (sols.length !== 1) bad.push(`${size}/${seed}/${difficulty} ${items.join(',')}: ${sols.length}`);
  }
  if (bad.length) throw new Error(bad.length + '\n' + bad.slice(0, 10).join('\n'));
}, 600_000);
