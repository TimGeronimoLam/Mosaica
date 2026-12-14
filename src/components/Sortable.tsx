import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

/**
 * Drag-and-drop reordering for a vertical list.
 *
 * - With a mouse, a row can be picked up anywhere that is not a control.
 * - With a finger or pen, the row's grip handle picks it up, so the rest of
 *   the row still scrolls the page.
 * - With the keyboard, the grip handle moves its row with the arrow keys.
 *
 * Rows other than the dragged one slide out of the way while it moves; the
 * order only changes (through `onMove`) when it is dropped. Near the top or
 * bottom of a scrolling panel the panel scrolls along.
 */

interface DragState {
  from: number;
  to: number;
  pointerId: number;
  startY: number;
  lastY: number;
  rects: DOMRect[];
  gap: number;
  scroller: HTMLElement;
  startScroll: number;
  /** A mouse press on a row only becomes a drag once the pointer has moved a little. */
  active: boolean;
}

const MOVE_THRESHOLD = 5;
const EDGE = 48;

const INTERACTIVE = 'input, button, a, select, textarea, [contenteditable], [data-no-drag]';

function scrollParent(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

export function useSortable(count: number, onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<DragState | null>(null);
  const [view, setView] = useState<{ from: number; to: number; dy: number } | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const pendingFocus = useRef<number | null>(null);
  const frame = useRef(0);

  const items = () => Array.from(listRef.current?.children ?? []) as HTMLElement[];

  // Window listeners for a drag in progress. Created once, so the same functions are added and removed.
  const h = useMemo(() => {
    const update = () => {
      const d = drag.current;
      if (!d || !d.active) return;
      const dy = d.lastY - d.startY + (d.scroller.scrollTop - d.startScroll);
      const r = d.rects[d.from];
      const centre = r.top + r.height / 2 + dy;
      let to = 0;
      d.rects.forEach((o, i) => {
        if (i !== d.from && o.top + o.height / 2 < centre) to++;
      });
      d.to = to;
      setView({ from: d.from, to, dy });
    };

    // Keeps scrolling while the pointer rests near the edge of the scrolling panel.
    const autoScroll = () => {
      const d = drag.current;
      if (!d || !d.active) return;
      const s = d.scroller;
      const isPage = s === document.scrollingElement || s === document.documentElement;
      const top = isPage ? 0 : s.getBoundingClientRect().top;
      const bottom = isPage ? window.innerHeight : s.getBoundingClientRect().bottom;
      let step = 0;
      if (d.lastY < top + EDGE) step = -Math.ceil(((top + EDGE - d.lastY) / EDGE) * 14);
      else if (d.lastY > bottom - EDGE) step = Math.ceil(((d.lastY - (bottom - EDGE)) / EDGE) * 14);
      if (step) {
        s.scrollTop += step;
        update();
      }
      frame.current = requestAnimationFrame(autoScroll);
    };

    const activate = () => {
      const d = drag.current!;
      d.active = true;
      window.getSelection()?.removeAllRanges();
      frame.current = requestAnimationFrame(autoScroll);
      update();
    };

    const finish = (commit: boolean) => {
      const d = drag.current;
      drag.current = null;
      cancelAnimationFrame(frame.current);
      setView(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      if (!d || !d.active) return;
      // The press that ended a drag must not also click whatever is under it.
      const swallow = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);
      if (commit && d.to !== d.from) onMoveRef.current(d.from, d.to);
    };

    function move(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      d.lastY = e.clientY;
      if (!d.active) {
        if (Math.abs(e.clientY - d.startY) < MOVE_THRESHOLD) return;
        activate();
      }
      e.preventDefault();
      update();
    }
    function up(e: PointerEvent) {
      if (drag.current && e.pointerId === drag.current.pointerId) finish(true);
    }
    function cancel(e: PointerEvent) {
      if (drag.current && e.pointerId === drag.current.pointerId) finish(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && drag.current) {
        e.preventDefault();
        finish(false);
      }
    }
    const listen = () => {
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', escape, true);
    };
    return { finish, activate, listen };
  }, []);

  const begin = (e: ReactPointerEvent, index: number, immediate: boolean) => {
    if (drag.current || count < 2) return;
    const els = items();
    const rects = els.map((el) => el.getBoundingClientRect());
    if (!rects[index]) return;
    const gap = rects.length > 1 ? Math.max(0, rects[1].top - rects[0].bottom) : 0;
    const scroller = scrollParent(listRef.current!);
    drag.current = { from: index, to: index, pointerId: e.pointerId, startY: e.clientY, lastY: e.clientY, rects, gap, scroller, startScroll: scroller.scrollTop, active: false };
    h.listen();
    if (immediate) h.activate();
  };

  useEffect(() => () => h.finish(false), [h]);

  // After a keyboard move, the grip of the row that moved keeps the focus.
  useEffect(() => {
    const i = pendingFocus.current;
    if (i === null) return;
    pendingFocus.current = null;
    listRef.current?.querySelectorAll<HTMLElement>('[data-sort-handle]')[i]?.focus();
  });

  /** Props for each row (an `li` of the list). */
  const itemProps = (index: number) => {
    let style: CSSProperties | undefined;
    let className = '';
    if (view && drag.current) {
      const d = drag.current;
      const shift = d.rects[d.from].height + d.gap;
      if (index === view.from) {
        style = { transform: `translateY(${view.dy}px)` };
        className = 'sort-dragging';
      } else if (view.from < view.to && index > view.from && index <= view.to) style = { transform: `translateY(${-shift}px)` };
      else if (view.to < view.from && index >= view.to && index < view.from) style = { transform: `translateY(${shift}px)` };
      if (!className) className = 'sort-shifting';
    }
    return {
      style,
      className,
      onPointerDown: (e: ReactPointerEvent) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        // Controls keep their own behaviour; a label's text still picks up the row.
        if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
        begin(e, index, false);
      },
    };
  };

  /** Props for a row's grip handle (a `button`). */
  const handleProps = (index: number) => ({
    'data-sort-handle': '',
    type: 'button' as const,
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      begin(e, index, true);
    },
    onKeyDown: (e: ReactKeyboardEvent) => {
      const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : null;
      if (to === null) return;
      e.preventDefault();
      if (to < 0 || to >= count || to === index) return;
      pendingFocus.current = to;
      onMoveRef.current(index, to);
    },
  });

  return { listRef, itemProps, handleProps, dragging: view !== null };
}

/** Moves one entry of an array to a new place. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
