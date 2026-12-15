import type { WhodunitObjectKind, WhodunitRoomKind } from '../../types';

/**
 * Everything that can stand in a whodunit flat. The order is the order in
 * which a flat is furnished (wide pieces first, then single ones, then the
 * ones that come several times), which keeps cases made before the
 * collection existed exactly as they were.
 */
export interface WhodunitItem {
  kind: WhodunitObjectKind;
  /** Rooms it belongs in, most fitting first. Without a room of these it goes anywhere. */
  homes: WhodunitRoomKind[];
  /** Placed two squares wide on flats at least this big (if there is room). */
  wideFrom?: number;
  /** Something to sit on: a person may be on it, and a statement can say so. Everything else fills its square. */
  seat?: boolean;
  /** Placed this many times, each in a different room. */
  copies?: (size: number) => number;
  /** Where the item is listed in the picker. */
  group: WhodunitRoomKind | 'anywhere';
}

const ALL: WhodunitRoomKind[] = ['balcony', 'bathroom', 'living', 'study', 'bedroom', 'hallway', 'kitchen'];
const fewCopies = (size: number) => (size >= 7 ? 3 : 2);

export const WHODUNIT_ITEMS: WhodunitItem[] = [
  // Wide pieces.
  { kind: 'futon', homes: ['living', 'bedroom', 'study'], wideFrom: 5, seat: true, group: 'living' },
  { kind: 'sofa', homes: ['living', 'study', 'bedroom'], wideFrom: 5, seat: true, group: 'living' },
  { kind: 'bed', homes: ['bedroom'], wideFrom: 5, seat: true, group: 'bedroom' },
  { kind: 'desk', homes: ['study', 'bedroom', 'living'], wideFrom: 6, group: 'study' },
  { kind: 'writingDesk', homes: ['study', 'bedroom', 'living'], wideFrom: 6, group: 'study' },
  { kind: 'piano', homes: ['living', 'study'], wideFrom: 6, group: 'living' },
  { kind: 'diningTable', homes: ['kitchen', 'living'], wideFrom: 6, group: 'kitchen' },
  // Single pieces.
  { kind: 'bread', homes: ['kitchen'], group: 'kitchen' },
  { kind: 'crochet', homes: ['living', 'bedroom', 'balcony'], group: 'living' },
  { kind: 'bags', homes: ['hallway', 'kitchen', 'balcony'], group: 'hallway' },
  { kind: 'bong', homes: ['balcony', 'living', 'bedroom'], group: 'balcony' },
  { kind: 'fridge', homes: ['kitchen'], group: 'kitchen' },
  { kind: 'stove', homes: ['kitchen'], group: 'kitchen' },
  { kind: 'coffee', homes: ['kitchen', 'living', 'study'], group: 'kitchen' },
  { kind: 'armchair', homes: ['living', 'study', 'bedroom'], seat: true, group: 'living' },
  { kind: 'tv', homes: ['living', 'bedroom'], group: 'living' },
  { kind: 'lamp', homes: ['living', 'study', 'bedroom'], group: 'living' },
  { kind: 'aquarium', homes: ['living', 'study'], group: 'living' },
  { kind: 'bookshelf', homes: ['study', 'living', 'bedroom', 'hallway'], group: 'study' },
  { kind: 'globe', homes: ['study', 'living'], group: 'study' },
  { kind: 'wardrobe', homes: ['bedroom', 'hallway'], group: 'bedroom' },
  { kind: 'mirror', homes: ['hallway', 'bedroom', 'bathroom'], group: 'bedroom' },
  { kind: 'bathtub', homes: ['bathroom'], group: 'bathroom' },
  { kind: 'toilet', homes: ['bathroom'], seat: true, group: 'bathroom' },
  { kind: 'washer', homes: ['bathroom', 'kitchen', 'hallway'], group: 'bathroom' },
  { kind: 'coatRack', homes: ['hallway', 'bedroom'], group: 'hallway' },
  { kind: 'umbrella', homes: ['hallway', 'balcony'], group: 'hallway' },
  { kind: 'clock', homes: ['hallway', 'living', 'study'], group: 'hallway' },
  { kind: 'deckChair', homes: ['balcony', 'living'], seat: true, group: 'balcony' },
  { kind: 'grill', homes: ['balcony'], group: 'balcony' },
  { kind: 'bicycle', homes: ['balcony', 'hallway'], group: 'balcony' },
  { kind: 'catTree', homes: ['living', 'bedroom', 'hallway'], group: 'anywhere' },
  { kind: 'guitar', homes: ['living', 'bedroom', 'study'], group: 'anywhere' },
  // Several of each.
  { kind: 'ivy', homes: ALL, copies: fewCopies, group: 'anywhere' },
  { kind: 'plant', homes: ALL, copies: fewCopies, group: 'anywhere' },
];

export const ITEM_BY_KIND = Object.fromEntries(WHODUNIT_ITEMS.map((i) => [i.kind, i])) as Record<WhodunitObjectKind, WhodunitItem>;

export const isItemKind = (k: unknown): k is WhodunitObjectKind => typeof k === 'string' && Object.hasOwn(ITEM_BY_KIND, k);

/** What a new case is furnished with: the classics of any flat. */
export const DEFAULT_ITEMS: WhodunitObjectKind[] = ['sofa', 'writingDesk', 'fridge', 'armchair', 'bookshelf', 'tv', 'bathtub', 'plant'];

/** What cases were furnished with before items could be chosen. Saved cases without a choice keep these, so they stay the same. */
export const ORIGINAL_ITEMS: WhodunitObjectKind[] = ['futon', 'desk', 'bread', 'crochet', 'bags', 'bong', 'ivy'];

/** A flat needs a few things for statements to point at, and too many leave no room to stand. */
export const MIN_ITEMS = 3;
export const MAX_ITEMS = 10;

/** The chosen kinds in furnishing order, without duplicates or unknown kinds. */
export function furnishingOrder(kinds: readonly WhodunitObjectKind[]): WhodunitItem[] {
  const chosen = new Set(kinds);
  return WHODUNIT_ITEMS.filter((i) => chosen.has(i.kind));
}

/** Nobody can stand on furniture, except what is made for sitting on. */
export function blocksCell(kind: WhodunitObjectKind): boolean {
  return !ITEM_BY_KIND[kind]?.seat;
}

/** Picker order: rooms, then the things that go anywhere. */
export const ITEM_GROUPS: (WhodunitRoomKind | 'anywhere')[] = ['living', 'kitchen', 'study', 'bedroom', 'bathroom', 'hallway', 'balcony', 'anywhere'];

/** A random, sensible set: one thing per room and one that goes anywhere, with at least one seat among them. */
export function randomItems(random: () => number = Math.random): WhodunitObjectKind[] {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const picked = ITEM_GROUPS.map((g) => pick(WHODUNIT_ITEMS.filter((i) => i.group === g)));
  if (!picked.some((i) => i.seat)) picked[0] = pick(WHODUNIT_ITEMS.filter((i) => i.group === 'living' && i.seat));
  return picked.map((i) => i.kind);
}
