import type { ModeId, Puzzle } from '../types';
import { MODE_BY_ID } from './modes';
import { ROOM_TINT } from './modes/whodunit';
import { isItemKind } from './modes/whodunitItems';
import { tr } from '../i18n';

/**
 * Share links carry the whole puzzle in the URL, compressed, so they work
 * without a server: `#/play?p=<payload>`. The payload is deflated JSON in
 * base64url.
 */
export interface SharedPuzzle {
  title: string;
  mode: ModeId;
  puzzle: Puzzle;
}

interface Payload {
  v: 1;
  t: string;
  m: ModeId;
  p: Puzzle;
}

function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const s = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const piped = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

export async function encodePuzzle(shared: SharedPuzzle): Promise<string> {
  // Portraits would make a whodunit link enormous; the shared case uses lettered tokens instead.
  const puzzle = shared.puzzle.kind === 'whodunit' ? { ...shared.puzzle, people: shared.puzzle.people.map(({ name }) => ({ name })) } : shared.puzzle;
  const payload: Payload = { v: 1, t: shared.title, m: shared.mode, p: puzzle };
  const json = new TextEncoder().encode(JSON.stringify(payload));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodePuzzle(code: string): Promise<SharedPuzzle> {
  try {
    const json = new TextDecoder().decode(await pipe(fromBase64Url(code), new DecompressionStream('deflate-raw')));
    const data = JSON.parse(json) as Payload;
    if (data.v !== 1 || typeof data.m !== 'string' || !Object.hasOwn(MODE_BY_ID, data.m) || !validPuzzle(data.p)) throw new Error('shape');
    return { title: String(data.t ?? ''), mode: data.m, puzzle: data.p };
  } catch {
    throw new Error(tr().play.badLink);
  }
}

/* ---------- Checking a payload that came from outside ---------- */

// A link can be damaged or hand-made, and the views trust a puzzle's shape, so
// everything they read is checked before a shared puzzle is shown.

const MAX_SIDE = 400;
const MAX_CELLS = 160_000;

const isInt = (v: unknown, lo = -Infinity, hi = Infinity): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ints = (v: unknown, lo: number, hi: number, length?: number): boolean =>
  Array.isArray(v) && (length === undefined || v.length === length) && v.every((x) => isInt(x, lo, hi));
const strings = (v: unknown, min = 0): v is string[] => Array.isArray(v) && v.length >= min && v.every((x) => typeof x === 'string');
const list = (v: unknown, each: (x: unknown) => boolean): boolean => Array.isArray(v) && v.every(each);

export function validPuzzle(p: unknown): p is Puzzle {
  if (!isObj(p) || !isInt(p.width, 1, MAX_SIDE) || !isInt(p.height, 1, MAX_SIDE)) return false;
  const w = p.width;
  const h = p.height;
  const n = w * h;
  if (n > MAX_CELLS) return false;
  const cell = (x: unknown) => isInt(x, 0, n - 1);
  const clueLine = (x: unknown) => list(x, (c) => isObj(c) && isInt(c.n, 1, MAX_SIDE) && isInt(c.c, 0, 255));
  switch (p.kind) {
    case 'nonogram':
      return (
        typeof p.color === 'boolean' &&
        strings(p.palette, 2) &&
        ints(p.cells, 0, p.palette.length - 1, n) &&
        Array.isArray(p.rows) && p.rows.length === h && p.rows.every(clueLine) &&
        Array.isArray(p.cols) && p.cols.length === w && p.cols.every(clueLine) &&
        (p.givens === undefined || list(p.givens, cell))
      );
    case 'colorByCode':
      return (
        typeof p.blank === 'boolean' &&
        strings(p.palette, 1) &&
        ints(p.cells, 0, p.palette.length - 1, n) &&
        strings(p.labels) &&
        list(p.legend, (e) => isObj(e) && isInt(e.code) && typeof e.color === 'string')
      );
    case 'mystery':
      return ints(p.cells, 0, 9, n);
    case 'fillapix':
      return ints(p.clues, -1, 9, n) && ints(p.solution, 0, 1, n) && list(p.givens, cell);
    case 'logipix':
      return (
        typeof p.color === 'boolean' &&
        strings(p.palette, 1) &&
        list(p.paths, (x) => isObj(x) && Array.isArray(x.cells) && x.cells.length > 0 && x.cells.every(cell) && isInt(x.color, 0, (p.palette as string[]).length - 1))
      );
    case 'labymage': {
      const portal = (x: unknown) => x === null || (isObj(x) && cell(x.cell) && ['N', 'E', 'S', 'W'].includes(x.side as string));
      return ints(p.open, 0, 15, n) && list(p.path, cell) && portal(p.entrance) && portal(p.exit);
    }
    case 'dots': {
      const pairs = (x: unknown) => list(x, (q) => Array.isArray(q) && q.length === 2 && isNum(q[0]) && isNum(q[1]));
      return isInt(p.total, 0) && list(p.loops, (l) => isObj(l) && pairs(l.points) && pairs(l.normals) && isInt(l.start, 0));
    }
    case 'whodunit': {
      if (w !== h || !list(p.people, (x) => isObj(x) && typeof x.name === 'string')) return false;
      const people = (p.people as unknown[]).length;
      const who = (x: unknown) => isInt(x, 0, people - 1);
      return (
        people >= 2 &&
        strings(p.roomKinds, 1) &&
        (p.roomKinds as string[]).every((k) => Object.hasOwn(ROOM_TINT, k)) &&
        ints(p.rooms, 0, (p.roomKinds as string[]).length - 1, n) &&
        list(p.objects, (o) => isObj(o) && isItemKind(o.kind) && Array.isArray(o.cells) && o.cells.every(cell)) &&
        list(
          p.clues,
          (c) =>
            isObj(c) &&
            typeof c.type === 'string' &&
            who(c.who) &&
            (c.other === undefined || who(c.other)) &&
            (c.type !== 'on' && c.type !== 'beside' ? true : isItemKind(c.object)),
        ) &&
        Array.isArray(p.solution) && p.solution.length === people && p.solution.every(cell) &&
        who(p.murderer)
      );
    }
    default:
      return false;
  }
}

/** The full link to play a puzzle, on whatever address the app is served from. */
export async function shareUrl(shared: SharedPuzzle): Promise<string> {
  const base = window.location.href.split('#')[0];
  return `${base}#/play?p=${await encodePuzzle(shared)}`;
}

/**
 * Hand the link to the system share sheet where there is one (phones),
 * otherwise copy it. Resolves to what happened, for the confirmation message.
 */
export async function shareLink(url: string, title: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, url });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
