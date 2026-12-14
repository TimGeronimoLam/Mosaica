import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ModeId, NonogramPuzzle, Puzzle } from '../types';
import { getMosaic } from '../lib/db';
import { MODE_BY_ID, editorPath } from '../lib/modes';
import {
  CROSS,
  UNSET,
  applyStroke,
  givenCells,
  isPlayable,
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
} from '../lib/play';
import { decodePuzzle, shareLink, shareUrl } from '../lib/share';
import { contrastText, darken, hexLuminance } from '../lib/color';
import { href, navigate } from '../router';
import { PuzzleSvg } from './PuzzleSvg';
import { useT, type Messages } from '../i18n';
import { IconArrowLeft, IconCheck, IconMinus, IconMore, IconPencil, IconPlus, IconPrinter, IconRedo, IconShare, IconUndo, IconX, ModeChip } from './Icons';
import { Menu, MenuItem } from './ui';
import { squarePath } from './svg/common';

interface Loaded {
  title: string;
  mode: ModeId;
  puzzle: Puzzle;
  /** The saved mosaic it comes from, or null for a shared link. */
  id: string | null;
  /** The share link's payload, when it came from one. */
  code: string | null;
}

/** A short, stable fingerprint of a puzzle, so saved progress is never applied to a changed puzzle. */
function fingerprint(p: PlayablePuzzle): string {
  const text = `${p.kind}:${p.width}x${p.height}:${target(p).join(',')}:${givenCells(p).join(',')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const printPath = (data: Loaded) => (data.id ? `/print/${data.id}` : `/print?p=${data.code}`);

export function PlayView({ id, code }: { id: string | null; code: string | null }) {
  const t = useT();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    (async () => {
      try {
        if (id) {
          const rec = await getMosaic(id);
          if (!rec) throw new Error(t.play.notFound);
          if (!cancelled) setData({ title: rec.title, mode: rec.mode, puzzle: rec.puzzle, id, code: null });
        } else if (code) {
          const shared = await decodePuzzle(code);
          if (!cancelled) setData({ ...shared, id: null, code });
        } else throw new Error(t.play.badLink);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
    // The language only changes error wording; do not reload for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, code]);

  if (error || (data && !isPlayable(data.puzzle))) {
    return (
      <div className="page narrow">
        <h1>{error ? t.play.shared : data?.title || t.untitled}</h1>
        <p className="muted">{error ?? t.play.notPlayable}</p>
        {data && !error && (
          <div className="paper-preview">
            <PuzzleSvg puzzle={data.puzzle} />
          </div>
        )}
        <p className="page-actions-row">
          {data && !error && (
            <a className="btn primary" href={href(printPath(data))}>
              <IconPrinter size={16} /> {t.play.print}
            </a>
          )}
          <a className={data && !error ? 'btn' : 'btn primary'} href={href('/')}>
            {t.backToMosaics}
          </a>
        </p>
      </div>
    );
  }
  if (!data) return <div className="page narrow muted">{t.play.loading}</div>;
  const puzzle = data.puzzle as PlayablePuzzle;
  return <Game key={`${data.id ?? 'link'}-${fingerprint(puzzle)}`} data={data} puzzle={puzzle} />;
}

/* ---------------- The game ---------------- */

interface SavedGame {
  marks: number[];
  elapsed: number;
}

function readSave(key: string, size: number): SavedGame | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedGame;
    return Array.isArray(saved.marks) && saved.marks.length === size ? saved : null;
  } catch {
    return null;
  }
}

interface Tool {
  value: number;
  label: string;
  color: string | null;
  code?: string;
  /** The swatch says it all: the label is only for screen readers and the tooltip. */
  bare?: boolean;
}

function toolsFor(p: PlayablePuzzle, t: Messages): Tool[] {
  if (p.kind === 'colorByCode') {
    return p.legend.filter((e) => !(p.blank && e.code === 0)).map((e) => ({ value: p.legend.indexOf(e), label: t.play.colour(String(e.code)), color: e.color, code: String(e.code) }));
  }
  const cross: Tool = { value: CROSS, label: t.play.cross, color: null };
  if (p.kind === 'nonogram' && p.color) {
    return [...p.palette.map((c, i) => ({ value: i, label: t.play.colour(String(i)), color: c, bare: true })).slice(1), cross];
  }
  return [{ value: 1, label: t.play.fill, color: '#1d2230' }, cross];
}

function formatTime(seconds: number): string {
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60) % 60;
  const h = Math.floor(seconds / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

const MIN_CELL = 6;
const MAX_CELL = 64;
const PAD = 6;

/** Space a nonogram's clues take, in cells' worth of width and height. */
function clueSlots(p: PlayablePuzzle): { left: number; top: number } {
  if (p.kind !== 'nonogram') return { left: 0, top: 0 };
  return { left: Math.max(1, ...p.rows.map((r) => r.length)), top: Math.max(1, ...p.cols.map((c) => c.length)) };
}

function Game({ data, puzzle: p }: { data: Loaded; puzzle: PlayablePuzzle }) {
  const t = useT();
  const pl = t.play;
  const storageKey = `mosaica.play.${data.id ?? 'link'}.${fingerprint(p)}`;
  const w = p.width;
  const h = p.height;
  const [initial] = useState(() => readSave(storageKey, w * h));
  const [marks, setMarks] = useState<number[]>(() => initial?.marks ?? newGame(p));
  const [elapsed, setElapsed] = useState(() => initial?.elapsed ?? 0);
  const [history, setHistory] = useState<{ past: number[][]; future: number[][] }>({ past: [], future: [] });
  const tools = useMemo(() => toolsFor(p, t), [p, t]);
  const [tool, setTool] = useState(tools[0].value);
  const [checked, setChecked] = useState<number[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const locked = useMemo(() => new Set(givenCells(p)), [p]);
  const solved = useMemo(() => isSolved(p, marks), [p, marks]);
  const [celebrate, setCelebrate] = useState(false);
  const wasSolved = useRef(isSolved(p, marks));
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);

  // Board geometry.
  const scroller = useRef<HTMLDivElement>(null);
  const slots = clueSlots(p);
  const slotOf = (cell: number) => Math.max(13, cell * 0.78);
  const [cell, setCell] = useState(24);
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
    setCell(Math.floor(Math.max(coarse ? 18 : 16, fit)));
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

  // Timer: runs while the puzzle is open, visible and unsolved.
  useEffect(() => {
    if (solved) return;
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') setElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [solved]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ marks, elapsed } satisfies SavedGame));
    } catch {
      /* storage full or blocked: progress just is not kept */
    }
  }, [storageKey, marks, elapsed]);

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

  const commit = useCallback((before: number[], after: number[]) => {
    setHistory((hst) => ({ past: [...hst.past.slice(-199), before], future: [] }));
    setMarks(after);
    setChecked(null);
  }, []);

  const marksRef = useRef(marks);
  marksRef.current = marks;
  const historyRef = useRef(history);
  historyRef.current = history;

  const undo = useCallback(() => {
    const hst = historyRef.current;
    if (!hst.past.length) return;
    setHistory({ past: hst.past.slice(0, -1), future: [marksRef.current, ...hst.future] });
    setMarks(hst.past[hst.past.length - 1]);
    setChecked(null);
  }, []);
  const redo = useCallback(() => {
    const hst = historyRef.current;
    if (!hst.future.length) return;
    const [next, ...rest] = hst.future;
    setHistory({ past: [...hst.past, marksRef.current], future: rest });
    setMarks(next);
    setChecked(null);
  }, []);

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

  /* ---------- Pointer input: strokes with one finger, pan and pinch with two ---------- */

  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const stroke = useRef<{ s: Stroke; start: number; last: number; before: number[]; next: number[]; axis: 'row' | 'col' | null } | null>(null);
  const gesture = useRef<{ dist: number; mid: { x: number; y: number }; cell: number; sl: number; st: number } | null>(null);
  const freehand = p.kind === 'colorByCode';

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

  const twoFingers = () => {
    const [a, b] = [...pointers.current.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // A second finger: this is a pan or a pinch, so take back the stroke the first finger began.
      if (stroke.current) setMarks(stroke.current.before);
      stroke.current = null;
      const g = twoFingers();
      gesture.current = { ...g, cell, sl: scroller.current?.scrollLeft ?? 0, st: scroller.current?.scrollTop ?? 0 };
      return;
    }
    // A solved board can still be moved and zoomed, but no longer painted.
    if (pointers.current.size > 2 || solved) return;
    const c = cellAt(e.clientX, e.clientY, false);
    if (c < 0) return;
    const value = e.button === 2 && !freehand ? CROSS : tool;
    const before = marksRef.current;
    const next = before.slice();
    const s = startStroke(next, c, value, locked);
    applyStroke(next, locked, c, s, true);
    stroke.current = { s, start: c, last: c, before, next, axis: null };
    setMarks(next);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g && pointers.current.size >= 2) {
      const now = twoFingers();
      const scale = now.dist / Math.max(1, g.dist);
      setCell(Math.max(MIN_CELL, Math.min(MAX_CELL, Math.round(g.cell * scale))));
      const el = scroller.current;
      if (el) {
        el.scrollLeft = g.sl - (now.mid.x - g.mid.x);
        el.scrollTop = g.st - (now.mid.y - g.mid.y);
      }
      return;
    }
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
      setMarks(next);
      return;
    }
    // Nonogram and Fill-a-Pix strokes run straight along the row or column they start in.
    if (!st.axis) st.axis = Math.floor(c / w) === Math.floor(st.start / w) ? 'row' : c % w === st.start % w ? 'col' : Math.abs((c % w) - (st.start % w)) >= Math.abs(Math.floor(c / w) - Math.floor(st.start / w)) ? 'row' : 'col';
    const next = st.before.slice();
    for (const [k, cc] of lineCells(w, st.start, c, st.axis).entries()) applyStroke(next, locked, cc, st.s, k === 0);
    st.next = next;
    st.last = c;
    setMarks(next);
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    const st = stroke.current;
    if (!st || pointers.current.size > 0) return;
    stroke.current = null;
    if (st.next.some((v, i) => v !== st.before[i])) commit(st.before, st.next);
  };

  /* ---------- Actions ---------- */

  const check = () => {
    const wrong = mistakes(p, marks);
    setChecked(wrong);
    setNotice(wrong.length ? pl.mistakes(wrong.length) : pl.noMistakes);
  };

  const restart = () => {
    if (!window.confirm(pl.confirmRestart)) return;
    commit(marks, newGame(p));
    setElapsed(0);
    setCelebrate(false);
    setNotice(null);
  };

  const share = async () => {
    try {
      const url = await shareUrl({ title: data.title, mode: data.mode, puzzle: p });
      const how = await shareLink(url, data.title || t.untitled);
      if (how !== 'cancelled') setNotice(how === 'shared' ? pl.linkShared : pl.linkCopied);
    } catch {
      setNotice(pl.shareFailed);
    }
  };

  const zoom = (f: number) => setCell((c) => Math.max(MIN_CELL, Math.min(MAX_CELL, Math.round(c * f))));
  const pct = Math.round(progress(p, marks) * 100);
  const title = data.title || t.untitled;
  const hint = p.kind === 'colorByCode' ? pl.hintPaint : coarse ? pl.hintTouch : pl.hintMouse;

  return (
    <div className={`play ${solved ? 'is-solved' : ''}`}>
      <div className="play-head">
        <a className="back-link" href={href('/')}>
          <IconArrowLeft size={16} /> {data.id ? t.header.mosaics : t.play.shared}
        </a>
        <div className="play-title-row">
          <h1 className="play-title">{title}</h1>
          <span className="play-meta">
            {MODE_BY_ID[data.mode] && <ModeChip mode={data.mode} name={t.modes[data.mode].name} />}
            <span className="play-progress" aria-label={pl.done(pct)}>
              <span className="play-progress-bar" style={{ width: `${pct}%` }} />
            </span>
            <span>{pl.done(pct)}</span>
            <span className="play-time" title={pl.time}>
              {formatTime(elapsed)}
            </span>
          </span>
        </div>
      </div>

      <div className="play-toasts">
        {celebrate && (
          <div className="play-solved" role="status">
            <span className="play-solved-mark" aria-hidden="true">
              <IconCheck size={22} />
            </span>
            <div>
              <strong>{pl.solved}</strong>
              <span>{pl.solvedLead(formatTime(elapsed))}</span>
            </div>
            <button className="btn small" onClick={() => void share()}>
              <IconShare size={16} /> {pl.share}
            </button>
            <button className="btn ghost icon-only small" onClick={() => setCelebrate(false)} aria-label={t.dismiss}>
              <IconX size={16} />
            </button>
          </div>
        )}

        {notice && !celebrate && (
          <div className="alert info compact play-notice" role="status">
            <span>{notice}</span>
            <button className="link" onClick={() => setNotice(null)}>
              {t.dismiss}
            </button>
          </div>
        )}
      </div>

      <div className="play-scroll" ref={scroller}>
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
              <svg
                className={`play-clues play-row-clues${stickLeft ? ' is-sticky' : ''}`}
                width={bx}
                height={H - by}
                viewBox={`0 ${by} ${bx} ${H - by}`}
                aria-hidden
              >
                <NonogramClues p={p} marks={marks} left={left} top={top} cell={cell} slot={slot} />
              </svg>
            )}
            <svg
              ref={svgRef}
              className="play-board"
              width={W - bx}
              height={H - by}
              viewBox={`${bx} ${by} ${W - bx} ${H - by}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              role="img"
              aria-label={title}
            >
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
                <path
                  d={checked.map((i) => squarePath(left + (i % w) * cell + 1.5, top + Math.floor(i / w) * cell + 1.5, cell - 3)).join('')}
                  fill="none"
                  stroke="#d6362a"
                  strokeWidth={2.5}
                />
              )}
            </svg>
          </div>
        </div>
      </div>

      <p className="play-hint muted">{hint}</p>

      <div className="play-bar" role="toolbar" aria-label={pl.tool}>
        <div className="play-tools" role="group" aria-label={pl.tool}>
          {tools.map((tl) => (
            <button
              key={tl.value}
              type="button"
              className={`play-tool ${tool === tl.value ? 'on' : ''} ${tl.code || tl.bare ? 'has-code' : ''}`}
              aria-pressed={tool === tl.value}
              aria-label={tl.label}
              title={tl.label}
              onClick={() => setTool(tl.value)}
            >
              {tl.color ? (
                <span className="play-swatch" style={{ background: tl.color, color: contrastText(tl.color), borderColor: hexLuminance(tl.color) > 0.8 ? darken(tl.color, 0.35) : 'transparent' }}>
                  {tl.code}
                </span>
              ) : (
                <span className="play-swatch cross" aria-hidden="true">
                  <IconX size={16} />
                </span>
              )}
              {!tl.code && !tl.bare && <span className="play-tool-label">{tl.label}</span>}
            </button>
          ))}
        </div>
        <div className="play-actions">
          <button className="btn ghost icon-only" onClick={undo} disabled={!history.past.length} aria-label={pl.undo} title={pl.undo}>
            <IconUndo size={18} />
          </button>
          <button className="btn ghost icon-only" onClick={redo} disabled={!history.future.length} aria-label={pl.redo} title={pl.redo}>
            <IconRedo size={18} />
          </button>
          <span className="play-zoom">
            <button className="btn ghost icon-only" onClick={() => zoom(1 / 1.25)} aria-label={t.editor.zoomOut} title={t.editor.zoomOut}>
              <IconMinus size={16} />
            </button>
            <button className="btn ghost icon-only" onClick={() => zoom(1.25)} aria-label={t.editor.zoomIn} title={t.editor.zoomIn}>
              <IconPlus size={16} />
            </button>
          </span>
          <button className="btn" onClick={check} disabled={solved} title={pl.checkTitle}>
            <IconCheck size={17} />
            <span>{pl.check}</span>
          </button>
          <Menu label={pl.more} triggerClassName="btn icon-only" trigger={<IconMore size={18} />}>
            <MenuItem icon={<IconShare size={16} />} onSelect={() => void share()}>
              {pl.share}
            </MenuItem>
            <MenuItem icon={<IconPrinter size={16} />} onSelect={() => navigate(printPath(data))}>
              {pl.print}
            </MenuItem>
            {data.id && (
              <MenuItem icon={<IconPencil size={16} />} onSelect={() => navigate(editorPath(data.mode, data.id!))}>
                {pl.editPuzzle}
              </MenuItem>
            )}
            <MenuItem danger icon={<IconUndo size={16} />} onSelect={restart}>
              {pl.restart}
            </MenuItem>
          </Menu>
        </div>
      </div>
    </div>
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
  const palette = p.kind === 'fillapix' ? ['#ffffff', '#1d2230'] : p.palette;
  const byValue = new Map<number, string[]>();
  const crosses: string[] = [];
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
    list.push(squarePath(x, y, cell));
    byValue.set(v, list);
  }
  const dots = p.kind === 'fillapix' || cell < 12;
  return (
    <g>
      {[...byValue].map(([v, d]) => (
        <path key={v} d={d.join('')} fill={palette[v] ?? '#1d2230'} />
      ))}
      {crosses.length > 0 && (
        <path d={crosses.join('')} fill="none" stroke="#8a8579" strokeWidth={dots ? Math.max(3, cell * 0.22) : Math.max(1.2, cell * 0.08)} strokeLinecap="round" />
      )}
    </g>
  );
});

/** Colour-by-code numbers, under the paint: a painted cell no longer needs its code. */
function Labels({ p, left, top, cell }: { p: PlayablePuzzle; left: number; top: number; cell: number }) {
  return useMemo(() => {
    if (p.kind !== 'colorByCode') return null;
    const longest = Math.max(...p.labels.map((l) => l.length));
    const size = cell * (longest <= 1 ? 0.56 : longest === 2 ? 0.5 : longest <= 4 ? 0.36 : 0.3);
    if (size < 4) return null;
    return (
      <g fontSize={size} textAnchor="middle" dominantBaseline="central" fill="#4a4f5c" className="play-text">
        {p.labels.map((l, i) =>
          p.blank && p.cells[i] === 0 ? null : (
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
        {p.rows.map((r, y) =>
          r.map((c, i) => clue(c.n, c.c, left - 4 - (r.length - 1 - i) * slot - slot / 2, top + y * cell + cell / 2 + 0.5, done.rows[y], `r${y}-${i}`)),
        )}
        {p.cols.map((col, x) =>
          col.map((c, i) => clue(c.n, c.c, left + x * cell + cell / 2, top - 4 - (col.length - 1 - i) * slot - slot / 2 + 0.5, done.cols[x], `c${x}-${i}`)),
        )}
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
          <text
            key={i}
            x={left + (i % p.width) * cell + cell / 2}
            y={top + Math.floor(i / p.width) * cell + cell / 2 + 0.5}
            fill={marks[i] === 1 ? '#ffffff' : '#1d2230'}
            opacity={settled[i] ? 0.35 : 1}
          >
            {c}
          </text>
        ),
      )}
    </g>
  );
}
