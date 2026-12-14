import { forwardRef, useLayoutEffect, useMemo, useState, type ReactNode, type RefObject } from 'react';

/**
 * Boards that play on top of the printed sheet: the sheet's own drawing
 * underneath, and a transparent layer with the same coordinates on top
 * that takes the input and shows the player's lines and marks.
 */

/**
 * The sheet's scale in screen pixels per drawing unit: first it fits the
 * view, but never so small that a `unit` (a maze cell, say) is harder to
 * hit than `minUnitPx`; big sheets scroll instead, starting with `focus`
 * (where to begin, in drawing units) in the middle of the view.
 */
export function useSheetScale(scroller: RefObject<HTMLElement | null>, W: number, H: number, unit: number, minUnitPx: number, focus?: [number, number]) {
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const floor = (coarse ? minUnitPx * 1.3 : minUnitPx) / unit;
  const min = Math.min(floor, 0.25);
  const max = 72 / unit;
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const maxH = parseFloat(getComputedStyle(el).maxHeight);
    const availW = el.clientWidth - 16;
    const availH = (Number.isFinite(maxH) ? maxH : window.innerHeight * 0.6) - 16;
    const s = Math.max(floor, Math.min(availW / W, availH / H, max));
    setScale(s);
    if (focus) {
      requestAnimationFrame(() => {
        el.scrollLeft = focus[0] * s - el.clientWidth / 2;
        el.scrollTop = focus[1] * s - el.clientHeight / 2;
      });
    }
    // Only on first layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { scale, setScale, min, max };
}

export const SheetBoard = forwardRef<SVGSVGElement, { W: number; H: number; scale: number; base: ReactNode; label: string; boardProps: object; children: ReactNode }>(function SheetBoard(
  { W, H, scale, base, label, boardProps, children },
  ref,
) {
  return (
    <div className="play-sheet play-paper" style={{ width: W * scale, height: H * scale }}>
      <div className="play-paper-base" aria-hidden="true">
        {base}
      </div>
      <svg ref={ref} className="play-board play-overlay" width={W * scale} height={H * scale} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} {...boardProps}>
        {children}
      </svg>
    </div>
  );
});

/** Where a pointer is, in the drawing units of `svg`. */
export function unitsAt(svg: SVGSVGElement, W: number, e: { clientX: number; clientY: number }): [number, number] {
  const r = svg.getBoundingClientRect();
  const k = W / r.width;
  return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
}
