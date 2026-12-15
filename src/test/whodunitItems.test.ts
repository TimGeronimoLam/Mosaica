import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { blocksCell, countPlacements, generateWhodunit } from '../lib/modes/whodunit';
import { DEFAULT_ITEMS, ITEM_GROUPS, MAX_ITEMS, MIN_ITEMS, ORIGINAL_ITEMS, WHODUNIT_ITEMS, isItemKind, randomItems } from '../lib/modes/whodunitItems';
import { createRng } from '../lib/rng';
import { ObjectIcon } from '../components/svg/WhodunitIcons';
import { whodunitRules } from '../components/svg/Whodunit';
import { en } from '../i18n/en';
import { de } from '../i18n/de';
import type { WhodunitObjectKind } from '../types';

/** Any 3 to 10 things from the collection, not only the sensible sets the picker deals. */
function anySet(seed: number): WhodunitObjectKind[] {
  const rng = createRng(seed);
  const all = rng.shuffle(WHODUNIT_ITEMS.map((i) => i.kind));
  return all.slice(0, MIN_ITEMS + rng.int(MAX_ITEMS - MIN_ITEMS + 1));
}

describe('whodunit furniture', () => {
  it('names and draws everything in the collection, in both languages', () => {
    const kinds = new Set(WHODUNIT_ITEMS.map((i) => i.kind));
    expect(kinds.size).toBe(WHODUNIT_ITEMS.length);
    expect(Object.keys(en.whodunit.objects).sort()).toEqual([...kinds].sort());
    for (const kind of kinds) {
      expect(de.whodunit.objects[kind].name).toBeTruthy();
      expect(de.whodunit.objects[kind].ref).toBeTruthy();
      for (const w of [1, 2]) expect(renderToStaticMarkup(createElement('svg', null, createElement(ObjectIcon, { kind, w })))).toMatch(/<(path|rect|circle|ellipse)/);
    }
  });

  it('lists every item under a group the picker shows', () => {
    for (const item of WHODUNIT_ITEMS) expect(ITEM_GROUPS).toContain(item.group);
    for (const kind of [...DEFAULT_ITEMS, ...ORIGINAL_ITEMS]) expect(isItemKind(kind)).toBe(true);
    expect(isItemKind('toString')).toBe(false);
    expect(DEFAULT_ITEMS.length).toBeGreaterThanOrEqual(MIN_ITEMS);
    expect(DEFAULT_ITEMS.length).toBeLessThanOrEqual(MAX_ITEMS);
  });

  it('deals surprise sets of one thing per room with somewhere to sit', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = createRng(seed);
      const set = randomItems(rng.next);
      expect(new Set(set).size).toBe(ITEM_GROUPS.length);
      expect(set.length).toBeLessThanOrEqual(MAX_ITEMS);
      expect(set.some((k) => !blocksCell(k))).toBe(true);
    }
  });

  it('furnishes a new case with the defaults, and an old one with what it always had', () => {
    const fresh = generateWhodunit({ size: 7, seed: 5, difficulty: 'normal', items: DEFAULT_ITEMS });
    expect(new Set(fresh.objects.map((o) => o.kind))).toEqual(new Set(DEFAULT_ITEMS));
    const old = generateWhodunit({ size: 7, seed: 5, difficulty: 'normal' });
    expect(new Set(old.objects.map((o) => o.kind))).toEqual(new Set(ORIGINAL_ITEMS));
  });

  it('only uses the chosen things', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const items = anySet(seed);
      const p = generateWhodunit({ size: 5 + (seed % 4), seed: seed * 31, difficulty: 'normal', items });
      for (const o of p.objects) expect(items).toContain(o.kind);
      for (const c of p.clues) if (c.type === 'on' || c.type === 'beside') expect(items).toContain(c.object);
    }
  });

  it('has exactly one answer, whatever the flat is furnished with', () => {
    const difficulties = ['easy', 'normal', 'hard'] as const;
    let cases = 0;
    for (const size of [5, 6, 7, 8]) {
      for (let seed = 1; seed <= 15; seed++) {
        const items = seed <= 3 ? DEFAULT_ITEMS : seed <= 9 ? randomItems(createRng(seed * 7 + size).next) : anySet(seed * 13 + size);
        const p = generateWhodunit({ size, seed: seed * 1013 + size, difficulty: difficulties[seed % 3], items });
        const blocked = new Set(p.objects.filter((o) => blocksCell(o.kind)).flatMap((o) => o.cells));
        for (const c of p.solution) expect(blocked.has(c)).toBe(false);
        expect(countPlacements(p, p.clues, 2, 5_000_000)).toBe(1);
        cases++;
      }
    }
    expect(cases).toBe(60);
  }, 120_000);

  it('names in the rules what can be sat on in this flat', () => {
    const p = generateWhodunit({ size: 7, seed: 3, difficulty: 'normal', items: ['sofa', 'armchair', 'fridge', 'plant'] });
    expect(whodunitRules(p, en)).toContain('except the sofa and the armchair, which you can sit on.');
    expect(whodunitRules(p, de)).toContain('außer auf dem Sofa und dem Sessel: Dort kann man sitzen.');
    const none = generateWhodunit({ size: 6, seed: 3, difficulty: 'normal', items: ['fridge', 'plant', 'tv'] });
    expect(whodunitRules(none, en)).toContain('Nobody stands on a square with an object. “Beside”');
  });
});
