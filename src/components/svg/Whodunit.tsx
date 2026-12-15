import { useId } from 'react';
import type { WhodunitClue, WhodunitPuzzle } from '../../types';
import { ROOM_TINT, personLabels } from '../../lib/modes/whodunit';
import { WHODUNIT_ITEMS } from '../../lib/modes/whodunitItems';
import { useT, type Messages } from '../../i18n';
import { SvgFrame } from './common';
import { ObjectIcon } from './WhodunitIcons';

export const W = 200;
export const BOARD = 150;
export const BX = (W - BOARD) / 2;
export const BY = 4;
const INK = '#2b2b2b';
const RED = '#c62828';

/** One statement as a sentence. The person it is about heads the card, so the sentence has no subject. */
export function clueText(c: WhodunitClue, p: WhodunitPuzzle, t: Messages): string {
  const w = t.whodunit;
  const name = (i: number) => p.people[i]?.name.trim() || personLabels(p.people)[i];
  switch (c.type) {
    case 'room':
      return w.clue.room(w.rooms[p.roomKinds[c.room]].at);
    case 'notRoom':
      return w.clue.notRoom(w.rooms[p.roomKinds[c.room]].at);
    case 'apart':
      return w.clue.apart(name(c.other));
    case 'on':
      return w.clue.on(w.objects[c.object].ref);
    case 'beside':
      return w.clue.beside(w.objects[c.object].ref);
    case 'alone':
      return w.clue.alone;
    case 'sameRoom':
      return w.clue.sameRoom(name(c.other));
    case 'dir':
      return w.clue.dir[c.dir](name(c.other));
  }
}

/** The rules for this case: they name the things in its flat that can be sat on. */
export function whodunitRules(p: WhodunitPuzzle, t: Messages): string {
  const seats = WHODUNIT_ITEMS.filter((i) => i.seat && p.objects.some((o) => o.kind === i.kind)).map((i) => t.whodunit.objects[i.kind].ref);
  return t.whodunit.rules(seats.length ? new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(seats) : null);
}

/** Rough width of a string in Helvetica, good enough to wrap lines without measuring. */
function textWidth(s: string, size: number): number {
  let w = 0;
  for (const ch of s) {
    if (/[ iljI.,:;'’!|]/.test(ch)) w += 0.28;
    else if (/[ftr\-()]/.test(ch)) w += 0.34;
    else if (/[mwMW]/.test(ch)) w += 0.86;
    else if (/[A-ZÄÖÜ]/.test(ch)) w += 0.69;
    else w += 0.55;
  }
  return w * size;
}

function wrap(s: string, size: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, size) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A person: their photo in a circle, or their letter. */
export function Token({
  cx,
  cy,
  r,
  photo,
  label,
  clip,
  ring = '#555',
  ringWidth = 0.08,
}: {
  cx: number;
  cy: number;
  r: number;
  photo?: string;
  label: string;
  clip: string;
  ring?: string;
  ringWidth?: number;
}) {
  const badge = r * 0.42;
  return (
    <g>
      {photo ? (
        <>
          <clipPath id={clip}>
            <circle cx={cx} cy={cy} r={r} />
          </clipPath>
          <image href={photo} x={cx - r} y={cy - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={ring} strokeWidth={r * ringWidth} />
          <circle cx={cx + r * 0.72} cy={cy + r * 0.72} r={badge} fill="#fff" stroke={ring} strokeWidth={r * 0.05} />
          <text x={cx + r * 0.72} y={cy + r * 0.72} fontSize={badge * (label.length > 1 ? 1 : 1.35)} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#111">
            {label}
          </text>
        </>
      ) : (
        <>
          <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={ring} strokeWidth={r * ringWidth} />
          <text x={cx} y={cy} fontSize={r * (label.length > 1 ? 0.85 : 1.15)} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#111">
            {label}
          </text>
        </>
      )}
    </g>
  );
}

const LEGEND_ROW = 9;
const LEGEND_SLOTS = 3;
const LEGEND_SLOT_W = (W - 8) / LEGEND_SLOTS;
const LEGEND_TEXT = 3.5;

/**
 * Where each object of the flat goes in the legend below the floor plan: three slots per row, in catalogue
 * order, with a long name taking two or three slots. Long entries are placed after the short ones so the
 * short ones pack tightly.
 */
export function objectLegend(p: WhodunitPuzzle, t: Messages) {
  const present = new Set(p.objects.map((o) => o.kind));
  const entries = WHODUNIT_ITEMS.filter((i) => present.has(i.kind)).map(({ kind }) => {
    const need = 16 + textWidth(t.whodunit.objects[kind].name, LEGEND_TEXT) + 2;
    return { kind, span: Math.min(LEGEND_SLOTS, Math.ceil(need / LEGEND_SLOT_W)) };
  });
  entries.sort((a, b) => a.span - b.span);
  let row = 0;
  let slot = 0;
  const placed = entries.map((e) => {
    if (slot + e.span > LEGEND_SLOTS) {
      row++;
      slot = 0;
    }
    const at = { ...e, x: 4 + slot * LEGEND_SLOT_W, row };
    slot += e.span;
    return at;
  });
  return { entries: placed, rows: placed.length ? row + 1 : 0 };
}

/** Height of the floor plan with its legend of objects. */
export function whodunitBoardHeight(p: WhodunitPuzzle, t: Messages): number {
  return BY + BOARD + 5 + objectLegend(p, t).rows * LEGEND_ROW + 2;
}

/** The whole sheet, or with `boardOnly` just the floor plan and its legend (for playing, where the statements are shown as text). */
export function WhodunitSvg({ puzzle: p, solution, boardOnly = false }: { puzzle: WhodunitPuzzle; solution: boolean; boardOnly?: boolean }) {
  const t = useT();
  const w = t.whodunit;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const n = p.width;
  const cell = BOARD / n;
  const labels = personLabels(p.people);
  const cx = (c: number) => BX + (c % n) * cell;
  const cy = (c: number) => BY + Math.floor(c / n) * cell;

  // Walls run wherever two rooms meet.
  const walls: string[] = [];
  for (let c = 0; c < n * n; c++) {
    if (c % n < n - 1 && p.rooms[c] !== p.rooms[c + 1]) walls.push(`M${cx(c) + cell} ${cy(c)}v${cell}`);
    if (c + n < n * n && p.rooms[c] !== p.rooms[c + n]) walls.push(`M${cx(c)} ${cy(c) + cell}h${cell}`);
  }
  const grid: string[] = [];
  for (let i = 1; i < n; i++) grid.push(`M${BX + i * cell} ${BY}v${BOARD}M${BX} ${BY + i * cell}h${BOARD}`);

  // Legend of the objects that are in this flat.
  const legend = objectLegend(p, t);
  const legendY = BY + BOARD + 5;

  // Suspect cards in two columns; each row is as tall as its taller card.
  const colW = (W - 12) / 2;
  const textX = 17;
  const size = 3.5;
  const lead = 4.5;
  const cards = p.people.map((person, who) => {
    const lines = p.clues.filter((c) => c.who === who).flatMap((c) => wrap(clueText(c, p, t), size, colW - textX - 2).map((text, i) => ({ text, first: i === 0 })));
    // On hard, some people have nothing to say.
    const silent = lines.length === 0;
    if (silent) lines.push({ text: w.clue.silent, first: true });
    return { who, person, lines, silent, height: Math.max(15, 7.5 + lines.length * lead + 1.5) };
  });
  let y = legendY + legend.rows * LEGEND_ROW + 4;
  const placed = cards.map((card, i) => {
    const mate = cards[i % 2 === 0 ? i + 1 : i - 1];
    const rowH = Math.max(card.height, mate?.height ?? 0);
    const pos = { ...card, x: 4 + (i % 2) * (colW + 4), y, rowH };
    if (i % 2 === 1) y += rowH + 3;
    return pos;
  });
  if (cards.length % 2 === 1) y += placed[placed.length - 1].rowH + 3;
  const H = boardOnly ? whodunitBoardHeight(p, t) : y + 1;

  return (
    <SvgFrame width={W} height={H} className="whodunit-svg">
      {/* Floors */}
      {p.rooms.map((room, c) => (
        <rect key={c} x={cx(c)} y={cy(c)} width={cell} height={cell} fill={ROOM_TINT[p.roomKinds[room]]} />
      ))}
      <path d={grid.join('')} fill="none" stroke="#9a968c" strokeWidth={0.25} />
      <path d={walls.join('')} fill="none" stroke={INK} strokeWidth={1.1} strokeLinecap="square" />
      <rect x={BX} y={BY} width={BOARD} height={BOARD} fill="none" stroke={INK} strokeWidth={1.5} />

      {/* Room names, in the first cell of each room */}
      <g fontSize={Math.min(3.2, cell * 0.16)} fill="#6d6a63" fontWeight={700} letterSpacing={0.15}>
        {p.roomKinds.map((kind, room) => {
          const first = p.rooms.indexOf(room);
          return (
            <text key={room} x={cx(first) + cell * 0.07} y={cy(first) + cell * 0.19}>
              {w.rooms[kind].name.toUpperCase()}
            </text>
          );
        })}
      </g>

      {p.objects.map((o, i) => (
        <g key={i} transform={`translate(${cx(o.cells[0])} ${cy(o.cells[0]) + cell * 0.06}) scale(${cell})`}>
          <ObjectIcon kind={o.kind} w={o.cells.length} />
        </g>
      ))}

      {solution &&
        p.solution.map((c, who) => (
          <g key={who}>
            <Token
              cx={cx(c) + cell / 2}
              cy={cy(c) + cell / 2}
              r={cell * 0.34}
              photo={p.people[who].photo}
              label={labels[who]}
              clip={`${uid}s${who}`}
              ring={who === p.murderer ? RED : '#444'}
              ringWidth={who === p.murderer ? 0.2 : 0.08}
            />
            {who === 0 && (
              <path
                d={`M${cx(c) + cell * 0.2} ${cy(c) + cell * 0.2}l${cell * 0.6} ${cell * 0.6}M${cx(c) + cell * 0.8} ${cy(c) + cell * 0.2}l${-cell * 0.6} ${cell * 0.6}`}
                stroke={RED}
                strokeWidth={cell * 0.05}
                strokeLinecap="round"
                opacity={0.85}
              />
            )}
          </g>
        ))}

      {/* North is up */}
      <g transform={`translate(${BX + BOARD + 12} ${BY + 4})`} fill="none" stroke={INK} strokeWidth={0.6} strokeLinecap="round" strokeLinejoin="round">
        <text x={0} y={3.2} fontSize={4.6} fontWeight={700} textAnchor="middle" fill={INK} stroke="none">
          {w.north}
        </text>
        <path d="M0 18V6M-2.6 9.4L0 6l2.6 3.4" />
        <circle cx={0} cy={18} r={0.9} fill={INK} />
      </g>

      {legend.entries.map(({ kind, x, row }) => {
        const ly = legendY + row * LEGEND_ROW;
        const wide = p.objects.some((o) => o.kind === kind && o.cells.length > 1) ? 2 : 1;
        return (
          <g key={kind}>
            <g transform={`translate(${x + (wide === 1 ? 3.5 : 0)} ${ly}) scale(7)`}>
              <ObjectIcon kind={kind} w={wide} />
            </g>
            <text x={x + 16} y={ly + 4.6} fontSize={LEGEND_TEXT} fill="#222">
              {w.objects[kind].name}
            </text>
          </g>
        );
      })}

      {!boardOnly && placed.map(({ who, person, lines, silent, x, y: top, rowH }) => {
        const culprit = solution && who === p.murderer;
        const role = who === 0 ? w.victim : culprit ? w.culprit : null;
        const name = person.name.trim() || labels[who];
        return (
          <g key={who}>
            <rect x={x} y={top} width={colW} height={rowH} rx={2} fill={who === 0 ? '#f4f2ee' : '#fff'} stroke={culprit ? RED : '#bdb8ad'} strokeWidth={culprit ? 0.8 : 0.35} />
            <Token cx={x + 8.5} cy={top + 8} r={5.6} photo={person.photo} label={labels[who]} clip={`${uid}c${who}`} ring={culprit ? RED : '#444'} />
            <text x={x + textX} y={top + 5.6} fontSize={4.2} fontWeight={700} fill="#111">
              {name}
              {role && (
                <tspan dx={2} fontSize={2.9} fontWeight={700} fill={culprit ? RED : '#6d6a63'} letterSpacing={0.2}>
                  {role.toUpperCase()}
                </tspan>
              )}
            </text>
            <g fontSize={size} fill={silent ? '#77736b' : '#222'} fontStyle={silent ? 'italic' : undefined}>
              {lines.map((line, i) => (
                <text key={i} x={x + textX} y={top + 10.6 + i * lead}>
                  {line.text}
                </text>
              ))}
            </g>
          </g>
        );
      })}
    </SvgFrame>
  );
}
