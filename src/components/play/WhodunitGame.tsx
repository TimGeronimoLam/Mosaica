import { useCallback, useId, useMemo, useRef, useState } from 'react';
import type { WhodunitPuzzle } from '../../types';
import { clashes, freshWhodunit, misplaced, place, toggleCross, toggleNote, validWhodunitState, whodunitSolved, type WhodunitState } from '../../lib/games/whodunit';
import { personLabels } from '../../lib/modes/whodunit';
import { useT } from '../../i18n';
import { IconCheck, IconPencil, IconX } from '../Icons';
import { BOARD, BX, BY, Token, W, WhodunitSvg, clueText, whodunitBoardHeight, whodunitRules } from '../svg/Whodunit';
import { PlayFrame, ToolButton, formatTime, type Loaded } from './Frame';
import { fingerprint, usePlaySession } from './session';
import { useBoardGestures } from './gestures';
import { SheetBoard, unitsAt, useSheetScale } from './Sheet';

const CROSS = -1;
const RED = '#c62828';

/** Whodunit: put everyone where they stood, and the one alone with the victim did it. */
export function WhodunitGame({ data, puzzle: p }: { data: Loaded; puzzle: WhodunitPuzzle }) {
  const t = useT();
  const pl = t.play;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const n = p.width;
  const cell = BOARD / n;
  const labels = useMemo(() => personLabels(p.people), [p]);
  const nameOf = (i: number) => p.people[i].name.trim() || labels[i];
  const solvedOf = useCallback((s: WhodunitState) => whodunitSolved(p, s), [p]);
  const session = usePlaySession<WhodunitState>({
    // Photos stay out of the fingerprint: they are big, and a new photo does not change the case.
    storageKey: `mosaica.play.${data.id ?? 'link'}.${fingerprint({ ...p, people: p.people.map((x) => x.name) })}`,
    fresh: () => freshWhodunit(p),
    valid: validWhodunitState(p),
    isSolved: solvedOf,
    confirmRestart: pl.confirmRestart,
  });
  const s = session.state;
  const [tool, setTool] = useState(() => Math.max(0, s.at.indexOf(-1)));
  const [checked, setChecked] = useState<number[] | null>(null);
  // With notes on, tapping a square pencils the chosen person in ("could be here") instead of placing them.
  const [noting, setNoting] = useState(false);

  const H = whodunitBoardHeight(p, t);
  const scroller = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { scale, setScale, min, max } = useSheetScale(scroller, W, H, cell, 28);
  const press = useRef<number | null>(null);

  const cellAt = (e: { clientX: number; clientY: number }) => {
    const [ux, uy] = unitsAt(svgRef.current!, W, e);
    const x = Math.floor((ux - BX) / cell);
    const y = Math.floor((uy - BY) / cell);
    return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
  };

  const act = (c: number) => {
    const before = session.current();
    if (tool === CROSS) {
      session.commit(before, toggleCross(before, c));
      return;
    }
    if (noting) {
      session.commit(before, toggleNote(before, tool, c));
      return;
    }
    const after = place(before, tool, c);
    session.commit(before, after);
    // Someone new is on the plan: the next person off it is probably next.
    if (before.at[tool] < 0 && after.at[tool] >= 0) {
      const next = after.at.findIndex((at, i) => at < 0 && i !== tool);
      if (next >= 0) setTool(next);
    }
  };

  const { boardProps, zoomBy } = useBoardGestures(scroller, scale, setScale, min, max, session.stroking, {
    down: (e) => {
      if (session.solved) return false;
      const c = cellAt(e);
      if (c < 0) return false;
      press.current = c;
    },
    move: () => {},
    up: (e) => {
      const c = press.current;
      press.current = null;
      if (c !== null && cellAt(e) === c) {
        setChecked(null);
        act(c);
      }
    },
    cancel: () => {
      press.current = null;
    },
  });

  const clash = clashes(p, s);
  const check = () => {
    const wrong = misplaced(p, s);
    setChecked(wrong);
    session.setNotice(wrong.length ? pl.misplaced(wrong.length) : clash.length ? pl.clash : pl.noMistakes);
  };

  const base = useMemo(() => <WhodunitSvg puzzle={p} solution={false} boardOnly />, [p]);
  const x0 = (c: number) => BX + (c % n) * cell;
  const y0 = (c: number) => BY + Math.floor(c / n) * cell;
  const placedCount = s.at.filter((c) => c >= 0).length;

  const statements = (
    <section className="play-aside" aria-label={pl.statements}>
      <h2 className="play-aside-title">{pl.statements}</h2>
      <ul className="who-cards">
        {p.people.map((person, who) => {
          const lines = p.clues.filter((c) => c.who === who).map((c) => clueText(c, p, t));
          const culprit = session.solved && who === p.murderer;
          return (
            <li key={who} className={`who-card${culprit ? ' is-culprit' : ''}${who === 0 ? ' is-victim' : ''}`}>
              <PersonBadge photo={person.photo} label={labels[who]} />
              <div>
                <strong>
                  {nameOf(who)}
                  {who === 0 && <span className="who-role">{t.whodunit.victim}</span>}
                  {culprit && <span className="who-role culprit">{t.whodunit.culprit}</span>}
                </strong>
                {lines.length ? (
                  lines.map((line, i) => <p key={i}>{line}</p>)
                ) : (
                  <p className="muted">
                    <em>{t.whodunit.clue.silent}</em>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <PlayFrame
      data={data}
      session={session as never}
      pct={Math.round((placedCount / p.people.length) * 100)}
      hint={pl.hintWhodunit}
      rules={whodunitRules(p, t)}
      scroller={scroller}
      onCheck={check}
      onZoom={zoomBy}
      solvedText={pl.solvedWhodunit(nameOf(p.murderer), formatTime(session.elapsed))}
      aside={statements}
      tools={
        <>
          {p.people.map((person, who) => (
            <ToolButton key={who} on={tool === who} label={nameOf(who)} onClick={() => setTool(who)} compact className={s.at[who] >= 0 ? 'is-placed' : ''}>
              <PersonBadge photo={person.photo} label={labels[who]} />
              {s.at[who] >= 0 && (
                <span className="play-placed" aria-hidden="true">
                  <IconCheck size={11} />
                </span>
              )}
            </ToolButton>
          ))}
          <ToolButton on={tool === CROSS} label={pl.crossOut} onClick={() => setTool(CROSS)} compact>
            <span className="play-swatch cross" aria-hidden="true">
              <IconX size={16} />
            </span>
          </ToolButton>
          <ToolButton on={noting} label={pl.notes} onClick={() => setNoting((v) => !v)} compact className="play-toggle">
            <span className="play-swatch" aria-hidden="true">
              <IconPencil size={16} />
            </span>
          </ToolButton>
        </>
      }
    >
      <SheetBoard ref={svgRef} W={W} H={H} scale={scale} base={base} label={data.title || t.untitled} boardProps={boardProps}>
        {s.crosses.map((c) => (
          <path
            key={`x${c}`}
            d={`M${x0(c) + cell * 0.3} ${y0(c) + cell * 0.3}l${cell * 0.4} ${cell * 0.4}M${x0(c) + cell * 0.7} ${y0(c) + cell * 0.3}l${-cell * 0.4} ${cell * 0.4}`}
            stroke="#8a8579"
            strokeWidth={cell * 0.05}
            strokeLinecap="round"
          />
        ))}
        {(s.notes ?? []).map(([c, who]) => {
          if (s.at.includes(c)) return null;
          // Each person has a fixed spot in the square, like pencil marks in a sudoku.
          const k = Math.ceil(Math.sqrt(p.people.length));
          const sub = (cell * 0.86) / k;
          return (
            <text
              key={`n${c}-${who}`}
              x={x0(c) + cell * 0.07 + sub * ((who % k) + 0.5)}
              y={y0(c) + cell * 0.07 + sub * (Math.floor(who / k) + 0.5)}
              fontSize={sub * 0.78}
              fontWeight={600}
              fill="#2f6db5"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {labels[who]}
            </text>
          );
        })}
        {s.at.map((c, who) =>
          c < 0 ? null : (
            <g key={who}>
              <Token
                cx={x0(c) + cell / 2}
                cy={y0(c) + cell / 2}
                r={cell * 0.34}
                photo={p.people[who].photo}
                label={labels[who]}
                clip={`${uid}p${who}`}
                ring={clash.includes(c) || (session.solved && who === p.murderer) ? RED : '#444'}
                ringWidth={clash.includes(c) || (session.solved && who === p.murderer) ? 0.18 : 0.08}
              />
              {session.solved && who === 0 && (
                <path
                  d={`M${x0(c) + cell * 0.2} ${y0(c) + cell * 0.2}l${cell * 0.6} ${cell * 0.6}M${x0(c) + cell * 0.8} ${y0(c) + cell * 0.2}l${-cell * 0.6} ${cell * 0.6}`}
                  stroke={RED}
                  strokeWidth={cell * 0.05}
                  strokeLinecap="round"
                  opacity={0.85}
                />
              )}
              {checked?.includes(who) && <circle cx={x0(c) + cell / 2} cy={y0(c) + cell / 2} r={cell * 0.45} fill="none" stroke={RED} strokeWidth={cell * 0.05} strokeDasharray={`${cell * 0.12} ${cell * 0.08}`} />}
            </g>
          ),
        )}
      </SheetBoard>
    </PlayFrame>
  );
}

function PersonBadge({ photo, label }: { photo?: string; label: string }) {
  return photo ? (
    <img className="play-person" src={photo} alt="" />
  ) : (
    <span className="play-person" aria-hidden="true">
      {label}
    </span>
  );
}
