/**
 * The Mosaica mark: a coral disc whose left half is smooth, like the photo
 * that goes in, and whose right half is laid in tiles, like the puzzle that
 * comes out. Drawn in a 100 × 100 box.
 */

export const LOGO_CORAL = '#e4572e';
export const LOGO_INK = '#1d2230';

/** The smooth half: a half disc of radius 38 around (52, 50), with a small gap before the tiles. */
export const LOGO_HALF = 'M48 12 A38 38 0 0 0 48 88 Z';

/** The tiled half: a 3 × 6 grid of tiles, each laid where most of it lies inside the disc. */
export const LOGO_TILES: { x: number; y: number; size: number }[] = (() => {
  const cell = 38 / 3;
  const out: { x: number; y: number; size: number }[] = [];
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 3; i++) {
      const x0 = 52 + i * cell;
      const y0 = 12 + j * cell;
      let inside = 0;
      for (let a = 0; a < 4; a++) {
        for (let b = 0; b < 4; b++) {
          if (Math.hypot(x0 + ((a + 0.5) * cell) / 4 - 52, y0 + ((b + 0.5) * cell) / 4 - 50) <= 38) inside++;
        }
      }
      if (inside >= 8) out.push({ x: x0 + 1, y: y0 + 1, size: cell - 2 });
    }
  }
  return out;
})();

export interface LogoProps {
  size?: number;
  /** "tile" draws the mark on a dark rounded square, as the app icon does. */
  variant?: 'plain' | 'tile';
  className?: string;
}

export function Logo({ size = 24, variant = 'plain', className }: LogoProps) {
  const tile = variant === 'tile';
  // The tile variant shrinks the mark into the middle of a rounded square.
  const box = tile ? 150 : 100;
  const shift = tile ? 25 : 0;
  return (
    <svg className={`logo-mark ${className ?? ''}`} width={size} height={size} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
      {tile && <rect width={box} height={box} rx={34} fill={LOGO_INK} />}
      <g transform={shift ? `translate(${shift} ${shift})` : undefined} fill={LOGO_CORAL}>
        <path d={LOGO_HALF} />
        {LOGO_TILES.map((t) => (
          <rect key={`${t.x}-${t.y}`} x={t.x} y={t.y} width={t.size} height={t.size} rx={2.4} />
        ))}
      </g>
    </svg>
  );
}
