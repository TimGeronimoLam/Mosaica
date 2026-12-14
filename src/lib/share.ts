import type { ModeId, Puzzle } from '../types';
import { MODE_BY_ID } from './modes';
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
    if (data.v !== 1 || !MODE_BY_ID[data.m] || !data.p || typeof data.p.kind !== 'string' || !(data.p.width > 0) || !(data.p.height > 0)) throw new Error('shape');
    return { title: String(data.t ?? ''), mode: data.m, puzzle: data.p };
  } catch {
    throw new Error(tr().play.badLink);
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
