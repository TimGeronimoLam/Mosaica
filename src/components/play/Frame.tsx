import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import type { ModeId, Puzzle } from '../../types';
import { MODE_BY_ID, editorPath } from '../../lib/modes';
import { shareLink, shareUrl } from '../../lib/share';
import { recordSolved } from '../../lib/progress';
import { href, navigate } from '../../router';
import { useT } from '../../i18n';
import { IconArrowLeft, IconCheck, IconChevronDown, IconInfo, IconMinus, IconMore, IconPencil, IconPlus, IconPrinter, IconRedo, IconShare, IconUndo, IconX, ModeChip } from '../Icons';
import { Menu, MenuItem } from '../ui';
import type { PlaySession } from './session';

export interface Loaded {
  title: string;
  mode: ModeId;
  puzzle: Puzzle;
  /** The saved mosaic it comes from, or null for a shared link. */
  id: string | null;
  /** The share link's payload, when it came from one. */
  code: string | null;
}

export const printPath = (data: Loaded) => (data.id ? `/print/${data.id}` : `/print?p=${data.code}`);

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60) % 60;
  const h = Math.floor(seconds / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Shares the puzzle being played and says how it went. */
export function useShare(data: Loaded, setNotice: (s: string) => void) {
  const t = useT();
  return async () => {
    try {
      const url = await shareUrl({ title: data.title, mode: data.mode, puzzle: data.puzzle });
      const how = await shareLink(url, data.title || t.untitled);
      if (how !== 'cancelled') setNotice(how === 'shared' ? t.play.linkShared : t.play.linkCopied);
    } catch {
      setNotice(t.play.shareFailed);
    }
  };
}

/**
 * The page around a board: title, progress and clock, notices, the board
 * itself in a scrolling area, a hint, and the toolbar with the game's own
 * tools, undo/redo, zoom, an optional check and the menu.
 */
export function PlayFrame({
  data,
  session,
  pct,
  hint,
  rules,
  scroller,
  tools,
  status,
  solvedText,
  onCheck,
  checkLabel,
  checkTitle,
  onZoom,
  aside,
  children,
}: {
  data: Loaded;
  session: PlaySession<unknown>;
  pct: number;
  hint: string;
  /** The rules, when they depend on the puzzle (a whodunit names its seats). Defaults to the mode's rules. */
  rules?: string;
  scroller: RefObject<HTMLDivElement | null>;
  tools?: ReactNode;
  /** A short live status for the toolbar, such as the next dot to find. */
  status?: ReactNode;
  solvedText?: string;
  onCheck?: () => void;
  /** The check button's own wording, for games where it does something else (such as pointing out the next dot). */
  checkLabel?: string;
  checkTitle?: string;
  onZoom: (factor: number) => void;
  /** Shown beside the board on a wide screen and under it on a phone, such as a whodunit's statements. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const pl = t.play;
  const title = data.title || t.untitled;
  const share = useShare(data, session.setNotice);
  const { solved, elapsed, celebrate, notice } = session;
  // Remember the solve for the gallery. The clock stops when solved, so `elapsed` is the solving time.
  useEffect(() => {
    if (solved && data.id) recordSolved(data.id, data.puzzle, elapsed);
  }, [solved, elapsed, data.id, data.puzzle]);

  // Open the first time a kind of puzzle is played, except on a phone, where it would push the board off screen.
  const [rulesOpen, setRulesOpen] = useState(() => !rulesSeen(data.mode) && !window.matchMedia('(max-width: 719px)').matches);
  useEffect(() => {
    // Shown once by itself; after that it waits behind its line.
    markRulesSeen(data.mode);
  }, [data.mode]);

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
            <span className="play-done">{pl.done(pct)}</span>
            <span className="play-time" data-tip={pl.time}>
              {formatTime(elapsed)}
            </span>
          </span>
        </div>
      </div>

      <details className="rules play-rules" open={rulesOpen} onToggle={(e) => setRulesOpen(e.currentTarget.open)}>
        <summary>
          <IconInfo size={16} />
          {t.sheet.howToPlay}
          <IconChevronDown size={16} className="rules-chevron" />
        </summary>
        <p>{rules ?? t.modes[data.mode].rules}</p>
        <p className="play-controls">{hint}</p>
      </details>

      <div className="play-toasts">
        {celebrate && (
          <div className="play-solved" role="status">
            <span className="play-solved-mark" aria-hidden="true">
              <IconCheck size={22} />
            </span>
            <div>
              <strong>{pl.solved}</strong>
              <span>{solvedText ?? pl.solvedLead(formatTime(elapsed))}</span>
            </div>
            <button className="btn small" onClick={() => void share()}>
              <IconShare size={16} /> {pl.share}
            </button>
            <button className="btn ghost icon-only small" onClick={() => session.setCelebrate(false)} aria-label={t.dismiss}>
              <IconX size={16} />
            </button>
          </div>
        )}
        {notice && !celebrate && (
          <div className="alert info compact play-notice" role="status">
            <span>{notice}</span>
            <button className="link" onClick={() => session.setNotice(null)}>
              {t.dismiss}
            </button>
          </div>
        )}
      </div>

      <div className={aside ? 'play-stage has-aside' : 'play-stage'}>
        <div className="play-scroll" ref={scroller}>
          {children}
        </div>
        {aside}
      </div>

      <div className="play-bar" role="toolbar" aria-label={pl.tool}>
        {tools && (
          <div className="play-tools" role="group" aria-label={pl.tool}>
            {tools}
          </div>
        )}
        <div className="play-actions">
          {status && <span className="play-status">{status}</span>}
          <button className="btn ghost icon-only" onClick={session.undo} disabled={!session.canUndo} aria-label={pl.undo} data-tip={pl.undo}>
            <IconUndo size={18} />
          </button>
          <button className="btn ghost icon-only" onClick={session.redo} disabled={!session.canRedo} aria-label={pl.redo} data-tip={pl.redo}>
            <IconRedo size={18} />
          </button>
          <span className="play-zoom">
            <button className="btn ghost icon-only" onClick={() => onZoom(1 / 1.25)} aria-label={t.editor.zoomOut} data-tip={t.editor.zoomOut}>
              <IconMinus size={16} />
            </button>
            <button className="btn ghost icon-only" onClick={() => onZoom(1.25)} aria-label={t.editor.zoomIn} data-tip={t.editor.zoomIn}>
              <IconPlus size={16} />
            </button>
          </span>
          {onCheck && (
            <button className="btn" onClick={onCheck} disabled={solved} data-tip={checkTitle ?? pl.checkTitle}>
              <IconCheck size={17} />
              <span>{checkLabel ?? pl.check}</span>
            </button>
          )}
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
            <MenuItem danger icon={<IconUndo size={16} />} onSelect={session.restart}>
              {pl.restart}
            </MenuItem>
          </Menu>
        </div>
      </div>
    </div>
  );
}

const RULES_KEY = 'mosaica.rulesSeen';

function rulesSeen(mode: ModeId): boolean {
  try {
    return (JSON.parse(localStorage.getItem(RULES_KEY) ?? '[]') as string[]).includes(mode);
  } catch {
    return false;
  }
}

function markRulesSeen(mode: ModeId): void {
  try {
    const seen = JSON.parse(localStorage.getItem(RULES_KEY) ?? '[]') as string[];
    if (!seen.includes(mode)) localStorage.setItem(RULES_KEY, JSON.stringify([...seen, mode]));
  } catch {
    /* ignore */
  }
}

/** A toolbar button for picking a tool. */
export function ToolButton({ on, label, onClick, children, compact, className }: { on: boolean; label: string; onClick: () => void; children: ReactNode; compact?: boolean; className?: string }) {
  return (
    <button type="button" className={`play-tool ${on ? 'on' : ''} ${compact ? 'has-code' : ''} ${className ?? ''}`} aria-pressed={on} aria-label={label} data-tip={label} onClick={onClick}>
      {children}
      {!compact && <span className="play-tool-label">{label}</span>}
    </button>
  );
}
