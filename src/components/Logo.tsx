/**
 * The Mosaica mark: an "M" drawn as a solved 5 × 5 nonogram, its strokes
 * shading from coral to blue like tiles in a mosaic.
 */
export const LOGO_ROWS = ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'];

/** Colour of each filled tile, by column: the M's left leg, its V, and its right leg. */
const TILE: Record<string, string> = {
  '0': '#ef5b3a',
  '1': '#f59e2c',
  '2': '#f6c343',
  '3': '#21b38a',
  '4': '#1784b8',
};

export interface LogoProps {
  size?: number;
  /** "tile" draws the mark on a dark rounded square, as the app icon does. */
  variant?: 'plain' | 'tile';
  /** Show the empty squares of the grid (faintly). */
  grid?: boolean;
  className?: string;
}

export function logoTiles(): { x: number; y: number; color: string | null }[] {
  return LOGO_ROWS.flatMap((row, y) => row.split('').map((ch, x) => ({ x, y, color: ch === 'X' ? TILE[String(x)] : null })));
}

export function Logo({ size = 24, variant = 'plain', grid = true, className }: LogoProps) {
  const tile = variant === 'tile';
  // 5 tiles of 5 units with 1-unit gaps = 29 units; the tile variant adds a 5-unit margin.
  const inner = 29;
  const pad = tile ? 6 : 0;
  const box = inner + pad * 2;
  return (
    <svg className={`logo-mark ${className ?? ''}`} width={size} height={size} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
      {tile && <rect width={box} height={box} rx={9} fill="#1d2230" />}
      {logoTiles().map(({ x, y, color }) =>
        color || grid ? (
          <rect
            key={`${x}-${y}`}
            x={pad + x * 6}
            y={pad + y * 6}
            width={5}
            height={5}
            rx={1.2}
            fill={color ?? (tile ? '#262c3a' : 'currentColor')}
            opacity={color || tile ? 1 : 0.12}
          />
        ) : null,
      )}
    </svg>
  );
}
