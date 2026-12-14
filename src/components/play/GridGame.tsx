import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { NonogramPuzzle } from '../../types';
import {
  CROSS,
  UNSET,
  applyStroke,
  givenCells,
  isSolved,
  lineCells,
  mistakes,
  newGame,
  progress,
  satisfiedLines,
  settledClues,
  startStroke,
  target,
  type PlayablePuzzle,
  type Stroke,
} from '../../lib/play';
import { MYSTERY_POLYGONS } from '../../lib/pixelize';
import { contrastText, darken, hexLuminance } from '../../lib/color';
import { useT, type Messages } from '../../i18n';
import { IconX } from '../Icons';
import { squarePath } from '../svg/common';
import { PlayFrame, ToolButton, type Loaded } from './Frame';
import { usePlaySession } from './session';
import { useBoardGestures } from './gestures';

/**
 * Grid puzzles: nonograms, colour by code, Fill-a-Pix and mystery portraits.
 * Every cell holds one mark (see src/lib/play.ts). Nonogram and Fill-a-Pix
 * strokes run straight along a row or column; painting by code is freehand.
 */

interface Tool {
  value: number;
  label: string;
  color: string | null;
  code?: string;
  /** A mystery shape to show on the swatch. */
  shape?: number;
  /** The swatch says it all: the label is only for screen readers and the tooltip. */
  bare?: boolean;
}

function toolsFor(p: PlayablePuzzle, t: Messages): Tool[] {
  if (p.kind === 'colorByCode') {
    return p.legend.filter((e) => !(p.blank && e.code === 0)).map((e) => ({ value: p.legend.indexOf(e), label: t.play.colour(String(e.code)), color: e.color, code: String(e.code) }));
  }
  if (p.kind === 'mystery') {
    const used = new Set(p.cells);
    return MYSTERY_POLYGONS.map((_, code) => code)
      .filter((code) => code > 0 && used.has(code))
      .map((code) => ({ value: code, label: t.play.shape(code), color: '#ffffff', code: String(code), shape: code }));
  }
  const cross: Tool = { value: CROSS, label: t.play.cross, color: null };
  if (p.kind === 'nonogram' && p.color) {
    return [...p.palette.map((c, i) => ({ value: i, label: t.play.colour(String(i)), color: c, bare: true })).slice(1), cross];
  }
  return [{ value: 1, label: t.play.fill, color: '#1d2230' }, cross];
}

const MIN_CELL = 6;
const MAX_CELL = 64;
const PAD = 6;

/** Space a nonogram's clues take, in cells' worth of width and height. */
function clueSlots(p: PlayablePuzzle): { left: number; top: number } {
  if (p.kind !== 'nonogram') return { left: 0, top: 0 };
  return { left: Math.max(1, ...p.rows.map((r) => r.length)), top: Math.max(1, ...p.cols.map((c) => c.length)) };
}

/**
 * What a grid game's progress is kept under: only what the player works
 * towards (kind, size, picture, givens), so a new colour or title keeps it.
 * Unchanged since the first play mode, so saves from then still load.
 */
function gridKey(p: PlayablePuzzle): string {
  const text = `${p.kind}:${p.width}x${p.height}:${target(p).join(',')}:${givenCells(p).join(',')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const validMarks = (n: number) => (s: unknown): s is number[] => Array.isArray(s) && s.length === n && s.every((v) => Number.isInteger(v));

export function GridGame({ data, puzzle: p }: { data: Loaded; puzzle: PlayablePuzzle }) {
  const t = useT();
  const pl = t.play;
  const w = p.width;
  const h = p.height;
  const solvedOf = useCallback((m: number[]) => isSolved(p, m), [p]);
  const session = usePlaySession<number[]>({
    storageKey: `mosaica.play.${data.id ?? 'link'}.${gridKey(p)}`,
    fresh: () => newGame(p),
    valid: validMarks(w * h),
    legacy: (saved) => saved.marks,
    isSolved: solvedOf,
    confirmRestart: pl.confirmRestart,
  });
  const marks = session.state;
  const tools = useMemo(() => toolsFor(p, t), [p, t]);
  const [tool, setTool] = useState(tools[0].value);
  const [checked, setChecked] = useState<number[] | null>(null);
  const locked = useMemo(() => new Set(givenCells(p)), [p]);
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);

  // Board geometry.
  const scroller = useRef<HTMLDivElement>(null);
  const slots = clueSlots(p);
  const slotOf = (c: number) => Math.max(13, c * 0.78);
  // The zoom is kept as is; cells are drawn at whole pixels. Rounding the zoom itself would swallow small pinch and scroll steps.
  const [zoom, setZoom] = useState(24);
  const cell = Math.round(zoom);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Beyond the cells: padding on both sides, the gap before the clues and the border's outer half.
    const availW = el.clientWidth - PAD * 2 - (slots.left ? 4 : 0) - 2;
    // The scroller's own height limit (set in CSS from the viewport) is what the board has to fit.
    const maxH = parseFloat(getComputedStyle(el).maxHeight);
    const availH = (Number.isFinite(maxH) ? maxH : window.innerHeight * 0.6) - PAD * 2 - (slots.top ? 4 : 0) - 2;
    // Solve cell * cells + clue slots = available, with slots ≈ 0.78 cell (but at least 13px).
    const byW = availW / (w + slots.left * 0.78);
    const byH = availH / (h + slots.top * 0.78);
    // Big puzzles scroll rather than shrink below what a finger or a mouse can still hit.
    const fit = Math.min(byW, byH, 40);
    setZoom(Math.floor(Math.max(coarse ? 18 : 16, fit)));
    // Only on first layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const slot = slotOf(cell);
  const left = PAD + slots.left * slot + (slots.left ? 4 : 0);
  const top = PAD + slots.top * slot + (slots.top ? 4 : 0);
  const W = left + w * cell + PAD;
  const H = top + h * cell + PAD;
  // Nonogram clues live in their own strips, so they can stay in view while a big board scrolls.
  // All strips share one coordinate system and show their part of it through the viewBox.
  const split = p.kind === 'nonogram';
  const bx = split ? left - 2 : 0;
  const by = split ? top - 2 : 0;
  const [view, setView] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setView({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // A strip only sticks while it leaves most of the view to the board.
  const stickTop = by < view.h * 0.45;
  const stickLeft = bx < view.w * 0.45;

  /* ---------- Strokes ---------- */

  const svgRef = useRef<SVGSVGElement>(null);
  const stroke = useRef<{ s: Stroke; start: number; last: number; before: number[]; next: number[]; axis: 'row' | 'col' | null } | null>(null);
  const freehand = p.kind === 'colorByCode' || p.kind === 'mystery';

  const cellAt = (clientX: number, clientY: number, clamp: boolean): number => {
    const rect = svgRef.current!.getBoundingClientRect();
    let x = Math.floor((clientX - rect.left + bx - left) / cell);
    let y = Math.floor((clientY - rect.top + by - top) / cell);
    if (clamp) {
      x = Math.max(0, Math.min(w - 1, x));
      y = Math.max(0, Math.min(h - 1, y));
    } else if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    return y * w + x;
  };

  const { boardProps, zoomBy } = useBoardGestures(scroller, zoom, setZoom, MIN_CELL, MAX_CELL, session.stroking, {
    down: (e: ReactPointerEvent<Element>) => {
      // A solved board can still be moved and zoomed, but no longer painted.
      if (session.solved) return false;
      const c = cellAt(e.clientX, e.clientY, false);
      if (c < 0) return false;
      const value = e.button === 2 && !freehand ? CROSS : tool;
      const before = session.current();
      const next = before.slice();
      const s = startStroke(next, c, value, locked);
      applyStroke(next, locked, c, s, true);
      stroke.current = { s, start: c, last: c, before, next, axis: null };
      setChecked(null);
      session.preview(next);
    },
    move: (e) => {
      const st = stroke.current;
      if (!st) return;
      const c = cellAt(e.clientX, e.clientY, !freehand);
      if (c < 0 || c === st.last) return;
      if (freehand) {
        // Paint every cell between the last one and this one, so a quick swipe leaves no gaps.
        const next = st.next.slice();
        const [x0, y0, x1, y1] = [st.last % w, Math.floor(st.last / w), c % w, Math.floor(c / w)];
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let k = 1; k <= steps; k++) {
          const x = Math.round(x0 + ((x1 - x0) * k) / steps);
          const y = Math.round(y0 + ((y1 - y0) * k) / steps);
          applyStroke(next, locked, y * w + x, st.s);
        }
        st.next = next;
        st.last = c;
        session.preview(next);
        return;
      }
      // Nonogram and Fill-a-Pix strokes run straight along the row or column they start in.
      if (!st.axis) st.axis = Math.floor(c / w) === Math.floor(st.start / w) ? 'row' : c % w === st.start % w ? 'col' : Math.abs((c % w) - (st.start % w)) >= Math.abs(Math.floor(c / w) - Math.floor(st.start / w)) ? 'row' : 'col';
      const next = st.before.slice();
      for (const [k, cc] of lineCells(w, st.start, c, st.axis).entries()) applyStroke(next, locked, cc, st.s, k === 0);
      st.next = next;
      st.last = c;
      session.preview(next);
    },
    up: () => {
      const st = stroke.current;
      stroke.current = null;
      if (st && st.next.some((v, i) => v !== st.before[i])) session.commit(st.before, st.next);
    },
    cancel: () => {
      // A second finger: this is a pan or a pinch, so take back the stroke the first finger began.
      const st = stroke.current;
      stroke.current = null;
      if (st) session.preview(st.before);
    },
  });

  const check = () => {
    const wrong = mistakes(p, marks);
    setChecked(wrong);
    session.setNotice(wrong.length ? pl.mistakes(wrong.length) : pl.noMistakes);
  };

  const pct = Math.round(progress(p, marks) * 100);
  const hint = p.kind === 'colorByCode' ? pl.hintPaint : p.kind === 'mystery' ? pl.hintShapes : coarse ? pl.hintTouch : pl.hintMouse;

  return (
    <PlayFrame
      data={data}
      session={session as never}
      pct={pct}
      hint={hint}
      scroller={scroller}
      onCheck={check}
      onZoom={zoomBy}
      tools={tools.map((tl) => (
        <ToolButton key={tl.value} on={tool === tl.value} label={tl.label} onClick={() => setTool(tl.value)} compact={!!(tl.code || tl.bare)}>
          {tl.shape ? (
            <span className="play-swatch shape" aria-hidden="true">
              <svg viewBox="0 0 1 1" width="22" height="22">
                <polygon points={MYSTERY_POLYGONS[tl.shape] ?? ''} fill="#1d2230" />
              </svg>
              <span className="play-swatch-code">{tl.code}</span>
            </span>
          ) : tl.color ? (
            <span className="play-swatch" style={{ background: tl.color, color: contrastText(tl.color), borderColor: hexLuminance(tl.color) > 0.8 ? darken(tl.color, 0.35) : 'transparent' }}>
              {tl.code}
            </span>
          ) : (
            <span className="play-swatch cross" aria-hidden="true">
              <IconX size={16} />
            </span>
          )}
        </ToolButton>
      ))}
    >
      <div className="play-sheet" style={{ width: W }}>
        {p.kind === 'nonogram' && (
          <div className={`play-top${stickTop ? ' is-sticky' : ''}`} style={{ height: by }}>
            <div className={`play-corner${stickLeft ? ' is-sticky' : ''}`} style={{ width: bx }} />
            <svg className="play-clues" width={W - bx} height={by} viewBox={`${bx} 0 ${W - bx} ${by}`} aria-hidden>
              <NonogramClues p={p} marks={marks} left={left} top={top} cell={cell} slot={slot} />
            </svg>
          </div>
        )}
        <div className="play-main">
          {p.kind === 'nonogram' && (
            <svg className={`play-clues play-row-clues${stickLeft ? ' is-sticky' : ''}`} width={bx} height={H - by} viewBox={`0 ${by} ${bx} ${H - by}`} aria-hidden>
              <NonogramClues p={p} marks={marks} left={left} top={top} cell={cell} slot={slot} />
            </svg>
          )}
          <svg ref={svgRef} className="play-board" width={W - bx} height={H - by} viewBox={`${bx} ${by} ${W - bx} ${H - by}`} {...boardProps} role="img" aria-label={data.title || t.untitled}>
            <rect x={left} y={top} width={w * cell} height={h * cell} fill="#fff" />
            <Labels p={p} left={left} top={top} cell={cell} />
            <Paint p={p} marks={marks} left={left} top={top} cell={cell} />
            <Grid w={w} h={h} left={left} top={top} cell={cell} bold={p.kind === 'nonogram' ? 5 : 0} />
            {p.kind === 'fillapix' && <FillAPixClues p={p} marks={marks} left={left} top={top} cell={cell} />}
            {locked.size > 0 && (
              <path
                d={[...locked].map((i) => `M${left + (i % w) * cell + 2} ${top + Math.floor(i / w) * cell + 2}h${Math.max(3, cell * 0.22)}l${-Math.max(3, cell * 0.22)} ${Math.max(3, cell * 0.22)}z`).join('')}
                fill="#e4572e"
                opacity={0.8}
              />
            )}
            {checked && checked.length > 0 && (
              <path d={checked.map((i) => squarePath(left + (i % w) * cell + 1.5, top + Math.floor(i / w) * cell + 1.5, cell - 3)).join('')} fill="none" stroke="#d6362a" strokeWidth={2.5} />
            )}
          </svg>
        </div>
      </div>
    </PlayFrame>
  );
}

/* ---------------- Board layers ---------------- */

const Grid = memo(function Grid({ w, h, left, top, cell, bold }: { w: number; h: number; left: number; top: number; cell: number; bold: number }) {
  const thin: string[] = [];
  const thick: string[] = [];
  for (let x = 0; x <= w; x++) (bold && x % bold === 0 ? thick : thin).push(`M${left + x * cell} ${top}v${h * cell}`);
  for (let y = 0; y <= h; y++) (bold && y % bold === 0 ? thick : thin).push(`M${left} ${top + y * cell}h${w * cell}`);
  return (
    <g fill="none" shapeRendering="crispEdges">
      <path d={thin.join('')} stroke="#c9c4ba" strokeWidth={1} />
      {thick.length > 0 && <path d={thick.join('')} stroke="#3a4050" strokeWidth={1.5} />}
      <rect x={left} y={top} width={w * cell} height={h * cell} stroke="#1d2230" strokeWidth={2} />
    </g>
  );
});

const Paint = memo(function Paint({ p, marks, left, top, cell }: { p: PlayablePuzzle; marks: number[]; left: number; top: number; cell: number }) {
  const w = p.width;
  const palette = p.kind === 'fillapix' || p.kind === 'mystery' ? ['#ffffff', '#1d2230'] : p.palette;
  const byValue = new Map<number, string[]>();
  const crosses: string[] = [];
  // A drawn shape covers its code: the cell is whited out under it.
  const under: string[] = [];
  const r = cell * 0.22;
  for (let i = 0; i < marks.length; i++) {
    const v = marks[i];
    if (v === UNSET) continue;
    const x = left + (i % w) * cell;
    const y = top + Math.floor(i / w) * cell;
    if (v === CROSS) {
      if (p.kind === 'fillapix' || cell < 12) crosses.push(`M${x + cell / 2 - 0.01} ${y + cell / 2}h0.02`);
      else crosses.push(`M${x + cell / 2 - r} ${y + cell / 2 - r}l${2 * r} ${2 * r}M${x + cell / 2 + r} ${y + cell / 2 - r}l${-2 * r} ${2 * r}`);
      continue;
    }
    const list = byValue.get(v) ?? [];
    if (p.kind === 'mystery') {
      under.push(squarePath(x, y, cell));
      // A shape is drawn as its polygon, scaled to the cell.
      const poly = MYSTERY_POLYGONS[v] ?? '';
      const pts = poly.split(' ').map((pt) => {
        const [px, py] = pt.split(',').map(Number);
        return `${x + px * cell} ${y + py * cell}`;
      });
      if (pts.length) list.push(`M${pts.join('L')}z`);
    } else list.push(squarePath(x, y, cell));
    byValue.set(v, list);
  }
  const dots = p.kind === 'fillapix' || cell < 12;
  return (
    <g>
      {under.length > 0 && <path d={under.join('')} fill="#fff" />}
      {[...byValue].map(([v, d]) => (
        <path key={v} d={d.join('')} fill={p.kind === 'mystery' ? '#1d2230' : (palette[v] ?? '#1d2230')} />
      ))}
      {crosses.length > 0 && (
        <path d={crosses.join('')} fill="none" stroke="#8a8579" strokeWidth={dots ? Math.max(3, cell * 0.22) : Math.max(1.2, cell * 0.08)} strokeLinecap="round" />
      )}
    </g>
  );
});

/** Code numbers, under the paint: a painted cell no longer needs its code. */
function Labels({ p, left, top, cell }: { p: PlayablePuzzle; left: number; top: number; cell: number }) {
  return useMemo(() => {
    if (p.kind !== 'colorByCode' && p.kind !== 'mystery') return null;
    const labels = p.kind === 'colorByCode' ? p.labels : p.cells.map((c) => (c ? String(c) : ''));
    const longest = Math.max(...labels.map((l) => l.length));
    const size = cell * (longest <= 1 ? 0.56 : longest === 2 ? 0.5 : longest <= 4 ? 0.36 : 0.3);
    if (size < 4) return null;
    const blank = (i: number) => (p.kind === 'colorByCode' ? p.blank && p.cells[i] === 0 : p.cells[i] === 0);
    return (
      <g fontSize={size} textAnchor="middle" dominantBaseline="central" fill="#4a4f5c" className="play-text">
        {labels.map((l, i) =>
          blank(i) ? null : (
            <text key={i} x={left + (i % p.width) * cell + cell / 2} y={top + Math.floor(i / p.width) * cell + cell / 2 + 0.5}>
              {l}
            </text>
          ),
        )}
      </g>
    );
  }, [p, left, top, cell]);
}

function NonogramClues({ p, marks, left, top, cell, slot }: { p: NonogramPuzzle; marks: number[]; left: number; top: number; cell: number; slot: number }) {
  const done = satisfiedLines(p, marks);
  const key = `${done.rows.join()}|${done.cols.join()}`;
  return useMemo(() => {
    const size = Math.min(slot * 0.72, 15);
    const clue = (n: number, c: number, cx: number, cy: number, faded: boolean, k: string) => {
      if (!p.color) {
        return (
          <text key={k} x={cx} y={cy} opacity={faded ? 0.3 : 1}>
            {n}
          </text>
        );
      }
      const hex = p.palette[c] ?? '#000';
      const s = slot * 0.86;
      return (
        <g key={k} opacity={faded ? 0.3 : 1}>
          <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} rx={s * 0.18} fill={hex} stroke={hexLuminance(hex) > 0.8 ? darken(hex, 0.35) : 'none'} />
          <text x={cx} y={cy} fill={contrastText(hex)}>
            {n}
          </text>
        </g>
      );
    };
    return (
      <g fontSize={size} textAnchor="middle" dominantBaseline="central" fill="#1d2230" fontWeight={600} className="play-text">
        {p.rows.map((r, y) => r.map((c, i) => clue(c.n, c.c, left - 4 - (r.length - 1 - i) * slot - slot / 2, top + y * cell + cell / 2 + 0.5, done.rows[y], `r${y}-${i}`)))}
        {p.cols.map((col, x) => col.map((c, i) => clue(c.n, c.c, left + x * cell + cell / 2, top - 4 - (col.length - 1 - i) * slot - slot / 2 + 0.5, done.cols[x], `c${x}-${i}`)))}
      </g>
    );
    // `key` stands for `done`, which is a fresh object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, key, left, top, cell, slot]);
}

function FillAPixClues({ p, marks, left, top, cell }: { p: PlayablePuzzle & { kind: 'fillapix' }; marks: number[]; left: number; top: number; cell: number }) {
  const settled = settledClues(p, marks);
  return (
    <g fontSize={cell * 0.6} textAnchor="middle" dominantBaseline="central" fontWeight={600} className="play-text">
      {p.clues.map((c, i) =>
        c < 0 ? null : (
          <text key={i} x={left + (i % p.width) * cell + cell / 2} y={top + Math.floor(i / p.width) * cell + cell / 2 + 0.5} fill={marks[i] === 1 ? '#ffffff' : '#1d2230'} opacity={settled[i] ? 0.35 : 1}>
            {c}
          </text>
        ),
      )}
    </g>
  );
}
