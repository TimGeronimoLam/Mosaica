import type { CSSProperties } from 'react';

export const CELL = 10;
export const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

export interface SvgFrameProps {
  width: number;
  height: number;
  className?: string;
  style?: CSSProperties;
  children: React.ReactNode;
}

export function SvgFrame({ width, height, className, style, children }: SvgFrameProps) {
  return (
    <svg
      className={`puzzle-svg ${className ?? ''}`}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
      style={style}
      fontFamily={FONT}
    >
      {children}
    </svg>
  );
}

/** Thin grid lines plus a bolder line every `bold` cells and around the outside. */
export function GridLines({
  x,
  y,
  cols,
  rows,
  bold = 5,
  cell = CELL,
  thin = 0.25,
  thick = 0.9,
  color = '#222',
  inner = true,
  border = true,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  bold?: number;
  cell?: number;
  thin?: number;
  thick?: number;
  color?: string;
  /** Lines between cells (thin and bold). */
  inner?: boolean;
  /** The outline around the grid. */
  border?: boolean;
}) {
  const thinPath: string[] = [];
  const thickPath: string[] = [];
  const w = cols * cell;
  const h = rows * cell;
  for (let i = 0; i <= cols; i++) {
    const px = x + i * cell;
    const edge = i === 0 || i === cols;
    if (edge ? border : inner) (edge || (bold > 0 && i % bold === 0) ? thickPath : thinPath).push(`M${px} ${y}v${h}`);
  }
  for (let j = 0; j <= rows; j++) {
    const py = y + j * cell;
    const edge = j === 0 || j === rows;
    if (edge ? border : inner) (edge || (bold > 0 && j % bold === 0) ? thickPath : thinPath).push(`M${x} ${py}h${w}`);
  }
  return (
    <g fill="none" stroke={color} strokeLinecap="square">
      <path d={thinPath.join('')} strokeWidth={thin} />
      <path d={thickPath.join('')} strokeWidth={thick} />
    </g>
  );
}

/** Path for one square. */
export function squarePath(x: number, y: number, size: number): string {
  return `M${x} ${y}h${size}v${size}h${-size}z`;
}

/** Half-width of the strips under shared edges, in grid units (a cell is CELL wide). */
const SEAM = 1;

/**
 * Strips of colour across every edge where two filled cells meet, to draw under the cells.
 * PDF viewers smooth each shape's edges on their own, so two squares that only touch let a
 * hairline of paper show between them. With a strip underneath, that hairline shows a
 * neighbour's colour instead. Strips never reach into empty cells.
 */
export function SeamUnderlay({ x, y, width, colors, cell = CELL }: { x: number; y: number; width: number; colors: (string | null)[]; cell?: number }) {
  const byColor = new Map<string, string[]>();
  const height = Math.ceil(colors.length / width);
  for (let i = 0; i < colors.length; i++) {
    const color = colors[i];
    if (!color) continue;
    const col = i % width;
    const row = Math.floor(i / width);
    const cx = x + col * cell;
    const cy = y + row * cell;
    const list = byColor.get(color) ?? [];
    if (col < width - 1 && colors[i + 1]) list.push(`M${cx + cell - SEAM} ${cy}h${2 * SEAM}v${cell}h${-2 * SEAM}z`);
    if (row < height - 1 && colors[i + width]) list.push(`M${cx} ${cy + cell - SEAM}h${cell}v${2 * SEAM}h${-cell}z`);
    byColor.set(color, list);
  }
  return (
    <g>
      {Array.from(byColor.entries()).map(([color, d]) => (d.length ? <path key={color} d={d.join('')} fill={color} stroke="none" /> : null))}
    </g>
  );
}

/** Coloured cells of a grid, batched per colour for a lighter SVG. */
export function CellFills({
  x,
  y,
  width,
  cells,
  palette,
  blank,
  cell = CELL,
}: {
  x: number;
  y: number;
  width: number;
  cells: number[];
  palette: string[];
  blank: boolean;
  cell?: number;
}) {
  const byColor = new Map<number, string[]>();
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i];
    if (blank && v === 0) continue;
    const cx = x + (i % width) * cell;
    const cy = y + Math.floor(i / width) * cell;
    const list = byColor.get(v) ?? [];
    list.push(squarePath(cx, cy, cell));
    byColor.set(v, list);
  }
  const colors = cells.map((v) => (blank && v === 0 ? null : (palette[v] ?? '#000')));
  return (
    <g>
      <SeamUnderlay x={x} y={y} width={width} colors={colors} cell={cell} />
      {Array.from(byColor.entries()).map(([v, d]) => (
        <path key={v} d={d.join('')} fill={palette[v] ?? '#000'} stroke="none" />
      ))}
    </g>
  );
}

/** Text labels centred in cells. */
export function CellText({
  x,
  y,
  width,
  labels,
  cell = CELL,
  fontSize,
  color = '#111',
  weight = 400,
}: {
  x: number;
  y: number;
  width: number;
  labels: (string | null)[];
  cell?: number;
  fontSize: number;
  color?: string;
  weight?: number;
}) {
  return (
    <g fontSize={fontSize} fill={color} textAnchor="middle" dominantBaseline="central" fontWeight={weight}>
      {labels.map((t, i) =>
        t ? (
          <text key={i} x={x + (i % width) * cell + cell / 2} y={y + Math.floor(i / width) * cell + cell / 2 + fontSize * 0.04}>
            {t}
          </text>
        ) : null,
      )}
    </g>
  );
}

/** How tall a wrapped legend is, and how many entries fit per row. */
export function legendLayout(count: number, totalWidth: number, entryWidth: number, rowHeight: number) {
  const perRow = Math.max(1, Math.floor(totalWidth / entryWidth));
  const rows = Math.ceil(count / perRow);
  return { perRow, rows, height: rows * rowHeight };
}
