import { useCallback, useMemo, useRef, useState } from 'react';
import type { LabymagePuzzle } from '../../types';
import { mazeSolved, mazeStart, offRoute, routeTo, validRoute } from '../../lib/games/labymage';
import { useT } from '../../i18n';
import { LabymageSvg, MAZE_CELL as CELL, MAZE_MARGIN as MARGIN } from '../svg/Labymage';
import { squarePath } from '../svg/common';
import { PlayFrame, formatTime, type Loaded } from './Frame';
import { fingerprint, usePlaySession } from './session';
import { useBoardGestures } from './gestures';
import { SheetBoard, unitsAt, useSheetScale } from './Sheet';

/** The player's line: a blue that stands apart from the black walls and the red of mistakes. */
const INK = '#2f6fd6';

/** A Labymage maze: draw the way from the entrance to the exit. */
export function MazeGame({ data, puzzle: p }: { data: Loaded; puzzle: LabymagePuzzle }) {
  const t = useT();
  const pl = t.play;
  const solvedOf = useCallback((r: number[]) => mazeSolved(p, r), [p]);
  const session = usePlaySession<number[]>({
    storageKey: `mosaica.play.${data.id ?? 'link'}.${fingerprint(p)}`,
    fresh: () => [mazeStart(p)],
    valid: validRoute(p),
    isSolved: solvedOf,
    confirmRestart: pl.confirmRestart,
  });
  const route = session.state;
  const [checked, setChecked] = useState<number[] | null>(null);

  const W = p.width * CELL + MARGIN * 2;
  const H = p.height * CELL + MARGIN * 2;
  const scroller = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { scale, setScale, min, max } = useSheetScale(scroller, W, H, CELL, 10, [
    MARGIN + (mazeStart(p) % p.width) * CELL + CELL / 2,
    MARGIN + Math.floor(mazeStart(p) / p.width) * CELL + CELL / 2,
  ]);
  const stroke = useRef<{ before: number[] } | null>(null);

  const cellAt = (e: { clientX: number; clientY: number }) => {
    const [ux, uy] = unitsAt(svgRef.current!, W, e);
    const x = Math.floor((ux - MARGIN) / CELL);
    const y = Math.floor((uy - MARGIN) / CELL);
    return x < 0 || y < 0 || x >= p.width || y >= p.height ? -1 : y * p.width + x;
  };

  const { boardProps, zoomBy } = useBoardGestures(scroller, scale, setScale, min, max, session.stroking, {
    down: (e) => {
      if (session.solved) return false;
      const c = cellAt(e);
      const now = session.current();
      const next = c < 0 ? null : routeTo(p, now, c);
      if (!next) return false;
      stroke.current = { before: now };
      setChecked(null);
      session.preview(next);
    },
    move: (e) => {
      if (!stroke.current) return;
      const c = cellAt(e);
      const now = session.current();
      if (c < 0 || c === now[now.length - 1]) return;
      const next = routeTo(p, now, c, true);
      if (next) session.preview(next);
    },
    up: () => {
      const st = stroke.current;
      stroke.current = null;
      const now = session.current();
      if (st && now.join() !== st.before.join()) session.commit(st.before, now);
    },
    cancel: () => {
      const st = stroke.current;
      stroke.current = null;
      if (st) session.preview(st.before);
    },
  });

  const check = () => {
    const wrong = offRoute(p, route);
    setChecked(wrong);
    session.setNotice(wrong.length ? pl.offRoute(wrong.length) : pl.noMistakes);
  };

  const base = useMemo(() => <LabymageSvg puzzle={p} solution={false} />, [p]);
  const centre = (c: number) => `${MARGIN + (c % p.width) * CELL + CELL / 2} ${MARGIN + Math.floor(c / p.width) * CELL + CELL / 2}`;
  const end = route[route.length - 1];
  // Progress is how far the route has come, not whether it is right: the bar should not give the way away.
  const pct = session.solved ? 100 : Math.min(99, Math.round((route.length / p.path.length) * 100));

  return (
    <PlayFrame data={data} session={session as never} pct={pct} hint={pl.hintMaze} scroller={scroller} onCheck={check} onZoom={zoomBy} solvedText={pl.solvedMaze(formatTime(session.elapsed))}>
      <SheetBoard ref={svgRef} W={W} H={H} scale={scale} base={base} label={data.title || t.untitled} boardProps={boardProps}>
        {checked && checked.length > 0 && <path d={checked.map((c) => squarePath(MARGIN + (c % p.width) * CELL, MARGIN + Math.floor(c / p.width) * CELL, CELL)).join('')} fill="rgba(214, 54, 42, 0.3)" />}
        <path d={`M${route.map(centre).join('L')}`} fill="none" stroke={INK} strokeWidth={CELL * 0.42} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
        <circle cx={MARGIN + (end % p.width) * CELL + CELL / 2} cy={MARGIN + Math.floor(end / p.width) * CELL + CELL / 2} r={CELL * 0.42} fill={INK} stroke="#fff" strokeWidth={CELL * 0.1} />
      </SheetBoard>
    </PlayFrame>
  );
}
