import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LogipixPuzzle } from '../../types';
import { isComplete, logipixClues, logipixProgress, logipixSolved, stepPath, stepsBetween, validLogipixState, wrongPaths, type LogipixState } from '../../lib/games/logipix';
import { contrastText, darken } from '../../lib/color';
import { useT } from '../../i18n';
import { squarePath } from '../svg/common';
import { PlayFrame, type Loaded } from './Frame';
import { fingerprint, usePlaySession } from './session';
import { useBoardGestures } from './gestures';

const PAD = 6;
const INK = '#1d2230';
const LINE = '#2f6fd6';

/** Logipix: join each number to its twin with a path of that many cells. */
export function LogipixGame({ data, puzzle: p }: { data: Loaded; puzzle: LogipixPuzzle }) {
  const t = useT();
  const pl = t.play;
  const w = p.width;
  const h = p.height;
  const clues = useMemo(() => logipixClues(p), [p]);
  const solvedOf = useCallback((s: LogipixState) => logipixSolved(p, s.paths), [p]);
  const session = usePlaySession<LogipixState>({
    storageKey: `mosaica.play.${data.id ?? 'link'}.${fingerprint(p)}`,
    fresh: () => ({ paths: [] }),
    valid: validLogipixState(p),
    isSolved: solvedOf,
    confirmRestart: pl.confirmRestart,
  });
  const paths = session.state.paths;
  const [checked, setChecked] = useState<number[] | null>(null);
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);

  const scroller = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // The zoom is kept as is; cells are drawn at whole pixels. Rounding the zoom itself would swallow small pinch and scroll steps.
  const [zoom, setZoom] = useState(24);
  const cell = Math.round(zoom);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const maxH = parseFloat(getComputedStyle(el).maxHeight);
    const availW = el.clientWidth - PAD * 2 - 2;
    const availH = (Number.isFinite(maxH) ? maxH : window.innerHeight * 0.6) - PAD * 2 - 2;
    setZoom(Math.floor(Math.max(coarse ? 22 : 18, Math.min(availW / w, availH / h, 44))));
    // Only on first layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const W = PAD * 2 + w * cell;
  const H = PAD * 2 + h * cell;

  const colourOf = (c: number) => (p.color ? (p.palette[clues[c]?.color ?? 0] ?? INK) : INK);

  const stroke = useRef<{ before: LogipixState; k: number; tappedEnd: boolean; moved: boolean } | null>(null);
  const cellAt = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left - PAD) / cell);
    const y = Math.floor((e.clientY - r.top - PAD) / cell);
    return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  };

  const { boardProps, zoomBy } = useBoardGestures(scroller, zoom, setZoom, 8, 72, session.stroking, {
    down: (e) => {
      if (session.solved) return false;
      const c = cellAt(e);
      if (c < 0) return false;
      const before = session.current();
      const next = before.paths.slice();
      let k = next.findIndex((path) => path[path.length - 1] === c);
      let tappedEnd = k >= 0;
      if (k < 0) {
        k = next.findIndex((path) => path[0] === c);
        if (k >= 0) {
          // A finished path can be picked up by either number; an unfinished one starts again from its number.
          next[k] = isComplete(clues, next[k]) ? [...next[k]].reverse() : [c];
          tappedEnd = true;
        }
      }
      if (k < 0) {
        k = next.findIndex((path) => path.includes(c));
        if (k >= 0) next[k] = next[k].slice(0, next[k].indexOf(c) + 1);
      }
      if (k < 0) {
        if (!clues[c]) return false;
        next.push([c]);
        k = next.length - 1;
      }
      stroke.current = { before, k, tappedEnd, moved: false };
      setChecked(null);
      session.preview({ paths: next });
    },
    move: (e) => {
      const st = stroke.current;
      if (!st) return;
      const c = cellAt(e);
      let now = session.current().paths;
      const path = now[st.k];
      if (!path) return;
      const last = path[path.length - 1];
      if (c < 0 || c === last) return;
      for (const step of stepsBetween(w, last, c)) {
        const next = stepPath(p, clues, now, st.k, step);
        if (!next) break;
        now = next;
      }
      if (now !== session.current().paths) {
        st.moved = true;
        session.preview({ paths: now });
      }
    },
    up: () => {
      const st = stroke.current;
      stroke.current = null;
      if (!st) return;
      let now = session.current().paths;
      const path = now[st.k] ?? [];
      // A tap on the end of a path clears it; a lone number that is not a 1 is not a path yet.
      if ((st.tappedEnd && !st.moved) || (path.length === 1 && clues[path[0]]?.n !== 1)) now = now.filter((_, i) => i !== st.k);
      // Every path starts on a number; anything else is a stray piece.
      now = now.filter((c) => c.length > 0 && clues[c[0]]);
      const after = { paths: now };
      if (JSON.stringify(after) !== JSON.stringify(st.before)) session.commit(st.before, after);
      else session.preview(st.before);
    },
    cancel: () => {
      const st = stroke.current;
      stroke.current = null;
      if (st) session.preview(st.before);
    },
  });

  const check = () => {
    const wrong = wrongPaths(p, clues, paths);
    setChecked(wrong.flatMap((i) => paths[i]));
    session.setNotice(wrong.length ? pl.wrongPaths(wrong.length) : pl.noMistakes);
  };

  const x0 = (c: number) => PAD + (c % w) * cell;
  const y0 = (c: number) => PAD + Math.floor(c / w) * cell;
  const centre = (c: number) => `${x0(c) + cell / 2} ${y0(c) + cell / 2}`;
  const complete = paths.map((path) => isComplete(clues, path));
  const done = new Set(paths.flatMap((path, i) => (complete[i] ? path : [])));

  const grid = useMemo(() => {
    const thin: string[] = [];
    const thick: string[] = [];
    for (let x = 0; x <= w; x++) (x % 5 === 0 ? thick : thin).push(`M${PAD + x * cell} ${PAD}v${h * cell}`);
    for (let y = 0; y <= h; y++) (y % 5 === 0 ? thick : thin).push(`M${PAD} ${PAD + y * cell}h${w * cell}`);
    return (
      <g fill="none" shapeRendering="crispEdges">
        <path d={thin.join('')} stroke="#c9c4ba" strokeWidth={1} />
        <path d={thick.join('')} stroke="#3a4050" strokeWidth={1.5} />
        <rect x={PAD} y={PAD} width={w * cell} height={h * cell} stroke={INK} strokeWidth={2} />
      </g>
    );
  }, [w, h, cell]);

  return (
    <PlayFrame data={data} session={session as never} pct={Math.round(logipixProgress(p, clues, paths) * 100)} hint={pl.hintLogipix} scroller={scroller} onCheck={check} onZoom={zoomBy}>
      <div className="play-sheet" style={{ width: W }}>
        <svg ref={svgRef} className="play-board" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={data.title || t.untitled} {...boardProps}>
          <rect x={PAD} y={PAD} width={w * cell} height={h * cell} fill="#fff" />
          {/* Finished paths colour their cells: the picture appears as it is solved. */}
          {paths.map((path, i) =>
            complete[i] ? <path key={`f${i}`} d={path.map((c) => squarePath(x0(c), y0(c), cell)).join('')} fill={colourOf(path[0])} /> : null,
          )}
          {grid}
          {paths.map((path, i) =>
            path.length > 1 ? (
              <path
                key={`l${i}`}
                d={`M${path.map(centre).join('L')}`}
                fill="none"
                stroke={complete[i] ? (contrastText(colourOf(path[0])) === '#ffffff' ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.4)') : LINE}
                strokeWidth={complete[i] ? Math.max(1.5, cell * 0.08) : cell * 0.3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null,
          )}
          <g textAnchor="middle" dominantBaseline="central" fontWeight={600} className="play-text" fontSize={cell * 0.52}>
            {clues.map((clue, c) => {
              if (!clue) return null;
              const hex = colourOf(c);
              const filled = done.has(c);
              const cx = x0(c) + cell / 2;
              const cy = y0(c) + cell / 2 + 0.5;
              return (
                <g key={c}>
                  {p.color && !filled && <circle cx={cx} cy={cy} r={cell * 0.4} fill={hex} stroke={darken(hex, 0.4)} strokeWidth={1} />}
                  <text x={cx} y={cy} fill={filled || p.color ? contrastText(hex) : INK} fontSize={clue.n >= 10 ? cell * 0.44 : undefined}>
                    {clue.n}
                  </text>
                </g>
              );
            })}
          </g>
          {checked && checked.length > 0 && <path d={checked.map((c) => squarePath(x0(c) + 1.5, y0(c) + 1.5, cell - 3)).join('')} fill="none" stroke="#d6362a" strokeWidth={2.5} />}
        </svg>
      </div>
    </PlayFrame>
  );
}
