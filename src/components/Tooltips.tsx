import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * One tooltip for the whole app. Any element with `data-tip` gets it: on mouse hover after a short delay
 * (at once while another tip was just showing), on keyboard focus, and on a long press by touch.
 * The tip names the element for assistive tech through aria-describedby while it shows.
 */

const DELAY = 450;
const WARM = 400;
const LONG_PRESS = 450;
const ID = 'app-tooltip';

interface Tip {
  el: HTMLElement;
  text: string;
}

function tipTarget(node: EventTarget | null): HTMLElement | null {
  const el = (node as Element | null)?.closest?.('[data-tip]') as HTMLElement | null;
  return el && el.dataset.tip ? el : null;
}

// The tipped elements inside the last element the pointer was over, so moving across a big board
// doesn't search its whole subtree on every move.
let lastHost: Element | null = null;
let hostTips: HTMLElement[] = [];

function tipAt(e: PointerEvent): HTMLElement | null {
  const direct = tipTarget(e.target);
  if (direct) return direct;
  const host = e.target as Element | null;
  if (!host?.querySelectorAll) return null;
  if (host !== lastHost) {
    lastHost = host;
    hostTips = Array.from(host.querySelectorAll<HTMLElement>('button[data-tip], input[data-tip], select[data-tip]'));
  }
  for (const el of hostTips) {
    if (!el.matches(':disabled')) continue;
    const r = el.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) return el;
  }
  return null;
}

export function Tooltips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let shown: HTMLElement | null = null;
    let lastHidden = 0;
    // A pressed element stays quiet until the pointer leaves it, so tips don't pop up mid-drag or after a click.
    let quiet: HTMLElement | null = null;
    let swallowClick = false;
    let pressAt: [number, number] | null = null;

    const show = (el: HTMLElement) => {
      window.clearTimeout(timer);
      if (!el.isConnected || !el.dataset.tip) return;
      if (shown && shown !== el) shown.removeAttribute('aria-describedby');
      shown = el;
      // Don't describe an element by its own name a second time.
      if (el.getAttribute('aria-label') !== el.dataset.tip) el.setAttribute('aria-describedby', ID);
      setTip({ el, text: el.dataset.tip });
    };
    const hide = () => {
      window.clearTimeout(timer);
      if (!shown) return;
      if (shown.getAttribute('aria-describedby') === ID) shown.removeAttribute('aria-describedby');
      shown = null;
      lastHidden = performance.now();
      setTip(null);
    };
    const later = (el: HTMLElement, ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => show(el), ms);
    };

    // Tracked by pointermove: disabled buttons get no pointer events of their own (the parent does), so
    // they are found by position.
    let candidate: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        // A finger that moves is dragging or scrolling, not asking what something is.
        if (pressAt && Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) > 8) {
          pressAt = null;
          if (!shown) window.clearTimeout(timer);
        }
        return;
      }
      const el = tipAt(e);
      if (el === candidate) return;
      candidate = el;
      if (quiet && el !== quiet) quiet = null;
      if (!el || el === quiet) return hide();
      if (shown || performance.now() - lastHidden < WARM) show(el);
      else later(el, DELAY);
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      candidate = null;
      quiet = null;
      hide();
    };
    const onDown = (e: PointerEvent) => {
      swallowClick = false;
      const el = tipTarget(e.target);
      const wasShown = shown;
      hide();
      quiet = el;
      if (e.pointerType === 'mouse' || !el) return;
      pressAt = [e.clientX, e.clientY];
      // A long press shows the tip instead of acting; the click that follows is swallowed.
      timer = window.setTimeout(() => {
        show(el);
        swallowClick = true;
      }, LONG_PRESS);
      if (wasShown === el) window.clearTimeout(timer);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      pressAt = null;
      window.clearTimeout(timer);
      if (shown) window.setTimeout(hide, 1500);
    };
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onFocus = (e: FocusEvent) => {
      const el = tipTarget(e.target);
      if (el && (e.target as Element).matches(':focus-visible')) show(el);
      else if (el !== shown) hide();
    };
    // Only a keyboard-shown tip goes with the focus; a hovered or pressed one stays until the pointer moves on.
    const onBlur = (e: FocusEvent) => {
      if (shown && shown === tipTarget(e.target) && (e.target as Element).matches(':focus-visible')) hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    // On window, so it runs before the router's link check on document and a swallowed click navigates nowhere.
    window.addEventListener('click', onClick, true);
    window.addEventListener('contextmenu', onClick, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    window.addEventListener('hashchange', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('contextmenu', onClick, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
      window.removeEventListener('hashchange', hide);
    };
  }, []);

  // Above the element, centred and kept on screen; below it when there's no room above.
  useLayoutEffect(() => {
    if (!tip || !bubble.current) {
      setPos(null);
      return;
    }
    const r = tip.el.getBoundingClientRect();
    // Measure at the left edge, where the width isn't squeezed by the right one.
    bubble.current.style.left = '0px';
    const b = bubble.current.getBoundingClientRect();
    const gap = 8;
    const margin = 6;
    const below = r.top - b.height - gap < margin;
    const x = Math.min(window.innerWidth - b.width - margin, Math.max(margin, r.left + r.width / 2 - b.width / 2));
    const y = below ? r.bottom + gap : r.top - b.height - gap;
    // Put it back by hand too: when the place comes out the same as last time, React sees no change to write.
    bubble.current.style.left = `${x}px`;
    bubble.current.style.top = `${y}px`;
    setPos({ x, y, below });
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div
      ref={bubble}
      id={ID}
      role="tooltip"
      className={`tooltip ${pos ? 'shown' : ''} ${pos?.below ? 'below' : ''}`}
      style={pos ? { left: pos.x, top: pos.y } : { left: 0, top: 0 }}
    >
      {tip.text}
    </div>,
    document.body,
  );
}
