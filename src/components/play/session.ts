import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Everything a game on screen keeps besides its board: saved progress, the
 * clock, undo and redo, notices and the "solved" moment. The board itself is
 * any JSON value; each kind of puzzle decides what goes in it.
 */

interface Saved<S> {
  state: S;
  elapsed: number;
}

function readSave<S>(key: string, valid: (s: unknown) => s is S, legacy?: (saved: Record<string, unknown>) => unknown): Saved<S> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    // Saves from before every game shared this format keep their board under another name.
    const state = 'state' in saved ? saved.state : legacy?.(saved);
    return valid(state) && Number.isFinite(saved.elapsed) ? { state, elapsed: saved.elapsed as number } : null;
  } catch {
    return null;
  }
}

export interface PlaySession<S> {
  state: S;
  /** Shows a state without recording it, for a stroke in progress. */
  preview: (s: S) => void;
  /** Records a finished move: `before` goes onto the undo stack. */
  commit: (before: S, after: S) => void;
  /** The state as of the latest render or preview, for pointer handlers. */
  current: () => S;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  restart: () => void;
  elapsed: number;
  solved: boolean;
  celebrate: boolean;
  setCelebrate: (v: boolean) => void;
  notice: string | null;
  setNotice: (v: string | null) => void;
  /** True while a stroke is under way (set by the board's gestures). */
  stroking: { current: boolean };
}

export function usePlaySession<S>({
  storageKey,
  fresh,
  valid,
  isSolved,
  confirmRestart,
  legacy,
}: {
  storageKey: string;
  fresh: () => S;
  valid: (s: unknown) => s is S;
  isSolved: (s: S) => boolean;
  confirmRestart: string;
  /** Reads the board out of a save in an older format. */
  legacy?: (saved: Record<string, unknown>) => unknown;
}): PlaySession<S> {
  const [initial] = useState(() => readSave(storageKey, valid, legacy));
  const [state, setState] = useState<S>(() => initial?.state ?? fresh());
  // What the player has settled on: a stroke in progress only shows on the board, so passing
  // through a solved picture mid-stroke neither stops the clock nor celebrates.
  const [committed, setCommitted] = useState<S>(state);
  const [elapsed, setElapsed] = useState(() => initial?.elapsed ?? 0);
  const [history, setHistory] = useState<{ past: S[]; future: S[] }>({ past: [], future: [] });
  const [notice, setNotice] = useState<string | null>(null);
  const solved = useMemo(() => isSolved(committed), [isSolved, committed]);
  const stroking = useRef(false);
  const [celebrate, setCelebrate] = useState(false);
  const wasSolved = useRef(solved);

  const stateRef = useRef(state);
  stateRef.current = state;
  const historyRef = useRef(history);
  historyRef.current = history;

  const preview = useCallback((s: S) => {
    stateRef.current = s;
    setState(s);
  }, []);
  const settle = (s: S) => {
    stateRef.current = s;
    setState(s);
    setCommitted(s);
  };
  const commit = useCallback((before: S, after: S) => {
    setHistory((h) => ({ past: [...h.past.slice(-199), before], future: [] }));
    settle(after);
  }, []);
  // Undo and redo wait while a stroke is under way: the stroke would otherwise commit over them.
  const undo = useCallback(() => {
    const h = historyRef.current;
    if (!h.past.length || stroking.current) return;
    setHistory({ past: h.past.slice(0, -1), future: [stateRef.current, ...h.future] });
    settle(h.past[h.past.length - 1]);
  }, []);
  const redo = useCallback(() => {
    const h = historyRef.current;
    if (!h.future.length || stroking.current) return;
    const [next, ...rest] = h.future;
    setHistory({ past: [...h.past, stateRef.current], future: rest });
    settle(next);
  }, []);

  const restart = () => {
    if (!window.confirm(confirmRestart)) return;
    commit(stateRef.current, fresh());
    setElapsed(0);
    setCelebrate(false);
    setNotice(null);
  };

  // The clock runs while the puzzle is open, visible and unsolved.
  useEffect(() => {
    if (solved) return;
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') setElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [solved]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ state: committed, elapsed } satisfies Saved<S>));
    } catch {
      /* storage full or blocked: progress just is not kept */
    }
  }, [storageKey, committed, elapsed]);

  // Notices fade on their own; the board never moves under the player's finger.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (solved && !wasSolved.current) setCelebrate(true);
    wasSolved.current = solved;
  }, [solved]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return {
    state,
    preview,
    commit,
    current: () => stateRef.current,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    restart,
    elapsed,
    solved,
    celebrate,
    setCelebrate,
    notice,
    setNotice,
    stroking,
  };
}

/** A short, stable fingerprint of any JSON value, so saved progress is never applied to a changed puzzle. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + text.length.toString(36);
}
