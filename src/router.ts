import { useEffect, useRef, useSyncExternalStore } from 'react';

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

function parse(): Route {
  const hash = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = hash.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return {
    path,
    segments: path.split('/').filter(Boolean),
    query: new URLSearchParams(queryPart ?? ''),
  };
}

/* ---------- Leave guards ----------
 * A page with unsaved work registers a guard. Leaving it (a link, the menu, the back button, closing the tab)
 * asks first. Hash links and navigate() ask before the URL changes; the back button and typed URLs can only be
 * undone after the fact, so the old address is pushed back. */

const guards = new Set<{ current: string | null }>();

function pendingMessage(): string | null {
  for (const g of guards) if (g.current) return g.current;
  return null;
}

/** True when nothing would be lost, or the user agreed to lose it. */
export function confirmLeave(): boolean {
  const message = pendingMessage();
  return !message || window.confirm(message);
}

/** While `message` is set, leaving the page or closing the tab asks first. */
export function useLeaveGuard(message: string | null): void {
  const ref = useRef<string | null>(message);
  ref.current = message;
  useEffect(() => {
    guards.add(ref);
    return () => {
      guards.delete(ref);
    };
  }, []);
}

let current: Route | null = null;
let currentHash = '';
/** Set once a change was already confirmed, so the hashchange that follows doesn't ask again. */
let confirmed = false;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  current = parse();
  currentHash = window.location.hash;
  window.addEventListener('hashchange', () => {
    if (window.location.hash === currentHash) return;
    if (!confirmed && !confirmLeave()) {
      history.pushState(null, '', currentHash || '#/');
      return;
    }
    confirmed = false;
    current = parse();
    currentHash = window.location.hash;
    listeners.forEach((l) => l());
  });
  // Ask before following an in-app link, so a refusal leaves the history untouched.
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const target = a?.getAttribute('href');
      if (!target || target === currentHash || a?.getAttribute('target')) return;
      if (confirmLeave()) confirmed = true;
      else e.preventDefault();
    },
    true,
  );
  window.addEventListener('beforeunload', (e) => {
    if (pendingMessage()) e.preventDefault();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current!);
}

/**
 * Goes to `path`, asking first if the page has unsaved work. Pass `force` when the work was just saved
 * (or deliberately thrown away) and the guard hasn't caught up yet.
 */
export function navigate(path: string, { force = false } = {}): void {
  const hash = href(path);
  if (hash === currentHash) return;
  if (!force && !confirmLeave()) return;
  confirmed = true;
  window.location.hash = hash;
}

export function href(path: string): string {
  return `#${path.startsWith('/') ? path : `/${path}`}`;
}

/** Fired when the header link to the open page is clicked again. */
export const RESTART_EVENT = 'mosaica:restart';
