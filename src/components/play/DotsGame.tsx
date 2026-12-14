import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DotsPuzzle } from '../../types';
import { dotList, joinedLines, validDots } from '../../lib/games/dots';
import { useT } from '../../i18n';
import { DotsSvg, dotsLayout } from '../svg/Dots';
import { PlayFrame, formatTime, type Loaded } from './Frame';
import { fingerprint, usePlaySession } from './session';
import { useBoardGestures } from './gestures';
import { SheetBoard, unitsAt, useSheetScale } from './Sheet';

const INK = '#2f6fd6';

/** Connect the dots: tap them in order, or drag from one to the next. */
export function DotsGame({ data, puzzle: p }: { data: Loaded; puzzle: DotsPuzzle }) {
  const t = useT();
  const pl = t.play;
  const dots = useMemo(() => dotList(p), [p]);
  const solvedOf = useCallback((n: number) => n >= dots.length, [dots]);
  const session = usePlaySession<number>({
    storageKey: `mosaica.play.${data.id ?? 'link'}.${fingerprint(p)}`,
    fresh: () => 0,
    valid: validDots(p),
    isSolved: solvedOf,
    confirmRestart: pl.confirmRestart,
  });
  const joined = session.state;
  const { W, H, px, fontSize, r } = dotsLayout(p);
  const scroller = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const start = dots[Math.min(joined, dots.length - 1)];
  const { scale, setScale, min, max } = useSheetScale(scroller, W, H, fontSize, 7, [px(start.x), px(start.y)]);
  const stroke = useRef<{ before: number } | null>(null);
  const [pointOut, setPointOut] = useState(false);

  useEffect(() => {
    if (!pointOut) return;
    const timer = window.setTimeout(() => setPointOut(false), 2600);
    return () => window.clearTimeout(timer);
  }, [pointOut]);

  /** Joins every next dot within reach of the pointer: a finger is wider than a dot, so the reach is at least ~20 px. */
  const reach = (e: { clientX: number; clientY: number }) => {
    const [ux, uy] = unitsAt(svgRef.current!, W, e);
    const tol = Math.max(20 / scale, fontSize * 1.1);
    let n = session.current();
    while (n < dots.length && Math.hypot(px(dots[n].x) - ux, px(dots[n].y) - uy) <= tol) n++;
    return n;
  };

  const { boardProps, zoomBy } = useBoardGestures(scroller, scale, setScale, min, max, session.stroking, {
    down: (e) => {
      if (session.solved) return false;
      const before = session.current();
      stroke.current = { before };
      const n = reach(e);
      if (n !== before) {
        setPointOut(false);
        session.preview(n);
      }
    },
    move: (e) => {
      if (!stroke.current) return;
      const n = reach(e);
      if (n !== session.current()) session.preview(n);
    },
    up: () => {
      const st = stroke.current;
      stroke.current = null;
      if (st && session.current() !== st.before) session.commit(st.before, session.current());
    },
    cancel: () => {
      const st = stroke.current;
      stroke.current = null;
      if (st) session.preview(st.before);
    },
  });

  const base = useMemo(() => <DotsSvg puzzle={p} solution={false} />, [p]);
  const lines = joinedLines(p, joined);
  const next = dots[joined];

  // Keep the next dot in view when it is pointed out.
  useEffect(() => {
    const el = scroller.current;
    if (!pointOut || !next || !el) return;
    const x = px(next.x) * scale - el.clientWidth / 2;
    const y = px(next.y) * scale - el.clientHeight / 2;
    el.scrollTo({ left: x, top: y, behavior: 'smooth' });
    // Only when asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointOut]);

  return (
    <PlayFrame
      data={data}
      session={session as never}
      pct={Math.round((joined / dots.length) * 100)}
      hint={pl.hintDots}
      scroller={scroller}
      status={next && <span className="play-next">{pl.nextDot(next.n)}</span>}
      onCheck={() => setPointOut(true)}
      checkLabel={pl.showNext}
      checkTitle={pl.showNextTitle}
      onZoom={zoomBy}
      solvedText={pl.solvedDots(formatTime(session.elapsed))}
    >
      <SheetBoard ref={svgRef} W={W} H={H} scale={scale} base={base} label={data.title || t.untitled} boardProps={boardProps}>
        {lines.map((l, i) => (
          <path
            key={i}
            d={`M${l.points.map(([x, y]) => `${px(x)} ${px(y)}`).join('L')}${l.closed ? 'z' : ''}`}
            fill={l.closed ? 'rgba(47, 111, 214, 0.1)' : 'none'}
            stroke={INK}
            strokeWidth={Math.max(r * 0.9, 1.6 / scale)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {joined > 0 && joined < dots.length && <circle cx={px(dots[joined - 1].x)} cy={px(dots[joined - 1].y)} r={r * 1.5} fill={INK} />}
        {pointOut && next && <circle className="play-pulse" cx={px(next.x)} cy={px(next.y)} r={fontSize * 1.2} fill="none" stroke="var(--accent)" strokeWidth={Math.max(r * 0.8, 2 / scale)} />}
      </SheetBoard>
    </PlayFrame>
  );
}
