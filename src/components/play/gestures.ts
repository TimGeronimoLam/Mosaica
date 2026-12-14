import { useEffect, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

/**
 * Pointer input for a game board: one finger (or the mouse) plays, two
 * fingers move the board and pinch to zoom, and Ctrl/⌘ + scroll zooms on a
 * desktop. Zooming keeps the point between the fingers (or under the
 * pointer) where it is.
 */

export interface BoardHandlers {
  /** A press that should play. Return false to ignore it. */
  down: (e: ReactPointerEvent<Element>) => boolean | void;
  move: (e: ReactPointerEvent<Element>) => void;
  up: (e: ReactPointerEvent<Element>) => void;
  /** A second finger arrived: undo whatever the first one started. */
  cancel: () => void;
}

export function useBoardGestures(
  scroller: RefObject<HTMLElement | null>,
  scale: number,
  setScale: (s: number) => void,
  min: number,
  max: number,
  /** Set while a finger or the mouse is playing, so undo and redo wait for the stroke to end. */
  stroking: { current: boolean },
  handlers: BoardHandlers,
) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const playing = useRef<number | null>(null);
  const gesture = useRef<{ dist: number; mx: number; my: number; scale: number; sl: number; st: number } | null>(null);
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const h = useRef(handlers);
  h.current = handlers;

  const clamp = (s: number) => Math.max(min, Math.min(max, s));

  /** Zoom to `next`, keeping the content point at (x, y) in the scroller's box in place. */
  const zoomAround = (next: number, x: number, y: number, from = scaleRef.current, sl?: number, st?: number) => {
    const el = scroller.current;
    const s = clamp(next);
    if (el) {
      const k = s / from;
      pendingScroll.current = { left: ((sl ?? el.scrollLeft) + x) * k - x, top: ((st ?? el.scrollTop) + y) * k - y };
    }
    setScale(s);
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    const p = pendingScroll.current;
    pendingScroll.current = null;
    if (el && p) {
      el.scrollLeft = p.left;
      el.scrollTop = p.top;
    }
  }, [scale, scroller]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAround(scaleRef.current * Math.exp(-e.deltaY * 0.003), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // zoomAround only reads refs and the stable setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scroller]);

  const local = (x: number, y: number) => {
    const r = scroller.current?.getBoundingClientRect();
    return { x: x - (r?.left ?? 0), y: y - (r?.top ?? 0) };
  };
  const twoFingers = () => {
    const [a, b] = [...pointers.current.values()];
    const m = local((a.x + b.x) / 2, (a.y + b.y) / 2);
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: m.x, my: m.y };
  };

  const onPointerDown = (e: ReactPointerEvent<Element>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      if (playing.current !== null) h.current.cancel();
      playing.current = null;
      stroking.current = false;
      const el = scroller.current;
      gesture.current = { ...twoFingers(), scale: scaleRef.current, sl: el?.scrollLeft ?? 0, st: el?.scrollTop ?? 0 };
      return;
    }
    if (pointers.current.size > 2) return;
    if (h.current.down(e) !== false) {
      playing.current = e.pointerId;
      stroking.current = true;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<Element>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g && pointers.current.size >= 2) {
      const now = twoFingers();
      const next = clamp(g.scale * (now.dist / Math.max(1, g.dist)));
      // Pan by how far the fingers moved, and zoom around where they started.
      const k = next / g.scale;
      pendingScroll.current = { left: (g.sl + g.mx) * k - now.mx, top: (g.st + g.my) * k - now.my };
      if (Math.abs(next - scaleRef.current) > 0.01) setScale(next);
      else {
        const el = scroller.current;
        if (el) {
          el.scrollLeft = pendingScroll.current.left;
          el.scrollTop = pendingScroll.current.top;
        }
        pendingScroll.current = null;
      }
      return;
    }
    if (playing.current === e.pointerId) h.current.move(e);
  };

  const onPointerUp = (e: ReactPointerEvent<Element>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (playing.current === e.pointerId) {
      playing.current = null;
      stroking.current = false;
      h.current.up(e);
    }
  };

  /** Zoom by a factor around the middle of the view, for the toolbar buttons. */
  const zoomBy = (f: number) => {
    const el = scroller.current;
    zoomAround(scaleRef.current * f, (el?.clientWidth ?? 0) / 2, (el?.clientHeight ?? 0) / 2);
  };

  return {
    zoomBy,
    boardProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

/** The largest scale at which a board of `w` × `h` units fits the scroller, within limits. */
export function fitScale(el: HTMLElement | null, w: number, h: number, min: number, max: number, pad = 12): number {
  if (!el) return min;
  const availW = el.clientWidth - pad * 2;
  const maxH = parseFloat(getComputedStyle(el).maxHeight);
  const availH = (Number.isFinite(maxH) ? maxH : window.innerHeight * 0.6) - pad * 2;
  return Math.max(min, Math.min(max, availW / w, availH / h));
}
