import type { CropBox, CropRatio } from './lib/crop';
import type { CellEdits } from './lib/edits';
import type { StoredMask } from './lib/mask';

/** Identifiers of the puzzle modes Mosaica can generate. */
export type ModeId =
  | 'nonogram'
  | 'colorNonogram'
  | 'colorByCode'
  | 'mystery'
  | 'fillapix'
  | 'logipix'
  | 'labymage'
  | 'dots'
  | 'whodunit';

/** How the source image is reduced to cells for a given mode. */
export type PixelKind = 'binary' | 'palette' | 'mystery';

export type LabelStyle = 'number' | 'sums';
/** How a cell's colour is taken from the photo pixels it covers. */
export type CellColor = 'average' | 'main';
export type DitherStyle = 'pattern' | 'diffusion';
export type SumOps = 'add' | 'addsub' | 'mul' | 'mixed';
export type Difficulty = 'easy' | 'normal';
export type WhodunitDifficulty = Difficulty | 'hard';

export interface MosaicSettings {
  gridWidth: number;
  gridHeight: number;
  lockAspect: boolean;
  /** Photo orientation: quarter turns clockwise (0..3), mirroring and a fine straighten angle (-45..45°). */
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  straighten: number;
  /**
   * The crop, as fractions of the transformed photo. Missing in mosaics made
   * before free cropping, which use the zoom/centre framing below.
   */
  crop?: CropBox;
  /** Shape the crop frame keeps while you resize it. */
  cropRatio: CropRatio;
  /** Older framing: zoom factor (1 = whole image, cover-fit) and centre point in 0..1. */
  zoom: number;
  cx: number;
  cy: number;
  /** Image adjustments, each -100..100. */
  brightness: number;
  contrast: number;
  saturation: number;
  /** Photo clean-up. autoLevels stretches the tones of the crop to the full range. */
  autoLevels: boolean;
  /** 0..100: remove uneven lighting (shadows across a face) while keeping detail. */
  localContrast: number;
  /** 0..100: flatten textures with an edge-preserving filter. */
  smooth: number;
  /** 0..100: keep thin dark features (eyes, lines) that averaging would lose. */
  darkDetails: number;
  /** 0..100: darken strong edges (or the traced outlines, when the photo has been traced) so outlines show. */
  outlines: number;
  /**
   * 0..100: perceptual downscaling. Brings back the contrast that averaging a
   * whole cell loses, so features thinner than a cell (an eye, a whisker, a
   * thin line) still show. Areas marked as detail always get the full effect.
   */
  restoreContrast: number;
  /** Binary modes: luminance cut 0..100 (cells darker than this are filled). */
  threshold: number;
  invert: boolean;
  dither: boolean;
  /** 0..3 passes of speckle removal (the older clean-up; new mosaics use minRegion). */
  despeckle: number;
  /**
   * Which converter turns the photo into cells. 1: the original (sRGB colours,
   * crop sampled from a 1024px copy). 2: renders the crop from the
   * full-resolution photo and matches colours in OKLab. Older mosaics stay on 1
   * so they regenerate exactly as saved.
   */
  converter: number;
  /** Average the pixels of a cell, or take the main colour so edges stay crisp. */
  cellColor: CellColor;
  /** Merge areas smaller than this many cells into their neighbours (0 = off). */
  minRegion: number;
  /** Dithering pattern when dither is on, and its strength 0..100. */
  ditherStyle: DitherStyle;
  ditherAmount: number;
  /** Palette modes. */
  colors: number;
  blankLightest: boolean;
  /** With blankLightest: leave the lightest colour white only if it is close to white (a yellow face stays yellow). */
  blankWhiteOnly: boolean;
  /** Colour-by-code. */
  labelStyle: LabelStyle;
  sumOps: SumOps;
  /** Connect the dots. */
  dotsDetail: number;
  dotsMinRegion: number;
  dotsMaxDots: number;
  /** Longest allowed gap between two dots, in cells. */
  dotsMaxGap: number;
  /** Logipix. */
  logipixMaxLen: number;
  logipixColor: boolean;
  /** Nonograms: print hint cells where logic would stall, so there is exactly one answer. */
  uniqueHints: boolean;
  /** Fill-a-Pix. */
  fillapixDifficulty: Difficulty;
  /** Labymage: how twisty the decoy corridors are (0..100). */
  mazeTwist: number;
  /** Whodunit: people on the floor plan (victim included) and how much the clues give away. */
  whodunitSize: number;
  whodunitDifficulty: WhodunitDifficulty;
  /** Whodunit: what the flat is furnished with. Cases saved before it could be chosen have none and keep the original set. */
  whodunitItems?: WhodunitObjectKind[];
  /** Seed for every random choice so a saved puzzle regenerates identically. */
  seed: number;
}

/** The pixel-art version of the image: one palette index per cell. */
export interface PixelGrid {
  width: number;
  height: number;
  /** Row-major palette indices. In 'mystery' kind these are shape codes 0..9. */
  cells: number[];
  /** Hex colours. For binary grids: [blank, ink]. */
  palette: string[];
  /** True when index 0 means "leave the cell empty". */
  blank: boolean;
  kind: PixelKind;
}

/* ---------- Puzzle data (what gets printed) ---------- */

export interface Clue {
  n: number;
  c: number;
}

export interface NonogramPuzzle {
  kind: 'nonogram';
  width: number;
  height: number;
  rows: Clue[][];
  cols: Clue[][];
  color: boolean;
  palette: string[];
  cells: number[];
  /** Hint cells printed already solved (filled, or dotted when blank) so the clues have exactly one answer. */
  givens?: number[];
}

export interface LegendEntry {
  code: number;
  color: string;
}

export interface ColorByCodePuzzle {
  kind: 'colorByCode';
  width: number;
  height: number;
  cells: number[];
  labels: string[];
  palette: string[];
  legend: LegendEntry[];
  blank: boolean;
}

export interface MysteryPuzzle {
  kind: 'mystery';
  width: number;
  height: number;
  /** Shape code per cell, 0..9. */
  cells: number[];
}

export interface FillAPixPuzzle {
  kind: 'fillapix';
  width: number;
  height: number;
  /** -1 = no clue, otherwise 0..9. */
  clues: number[];
  solution: number[];
  /** Cells that had to be given away because logic alone could not reach them. */
  givens: number[];
}

export interface LogipixPath {
  cells: number[];
  color: number;
}

export interface LogipixPuzzle {
  kind: 'logipix';
  width: number;
  height: number;
  color: boolean;
  palette: string[];
  paths: LogipixPath[];
}

export type Side = 'N' | 'E' | 'S' | 'W';

export interface MazePortal {
  cell: number;
  side: Side;
}

export interface LabymagePuzzle {
  kind: 'labymage';
  /** Maze dimensions (twice the picture grid). */
  width: number;
  height: number;
  /** Bitmask per cell of open sides: 1 = N, 2 = E, 4 = S, 8 = W. */
  open: number[];
  /** Cells of the solution route from entrance to exit. */
  path: number[];
  entrance: MazePortal | null;
  exit: MazePortal | null;
}

export interface DotLoop {
  /** Vertex positions in cell units, in drawing order. */
  points: [number, number][];
  /** Label direction hints (outward normal) per point. */
  normals: [number, number][];
  /** Number of the first dot in this loop. */
  start: number;
}

export interface DotsPuzzle {
  kind: 'dots';
  width: number;
  height: number;
  loops: DotLoop[];
  total: number;
}

export type WhodunitRoomKind = 'kitchen' | 'living' | 'study' | 'bedroom' | 'hallway' | 'balcony' | 'bathroom';
export type WhodunitObjectKind =
  | 'bread'
  | 'crochet'
  | 'bags'
  | 'ivy'
  | 'desk'
  | 'futon'
  | 'bong'
  | 'sofa'
  | 'bed'
  | 'writingDesk'
  | 'piano'
  | 'diningTable'
  | 'fridge'
  | 'stove'
  | 'coffee'
  | 'armchair'
  | 'tv'
  | 'lamp'
  | 'aquarium'
  | 'bookshelf'
  | 'globe'
  | 'wardrobe'
  | 'mirror'
  | 'bathtub'
  | 'toilet'
  | 'washer'
  | 'coatRack'
  | 'umbrella'
  | 'clock'
  | 'deckChair'
  | 'grill'
  | 'bicycle'
  | 'catTree'
  | 'guitar'
  | 'plant';
export type Compass = 'N' | 'E' | 'S' | 'W';

/** A statement about where `who` (an index into `people`) was. */
export type WhodunitClue =
  | { type: 'room'; who: number; room: number }
  | { type: 'notRoom'; who: number; room: number }
  | { type: 'on'; who: number; object: WhodunitObjectKind }
  | { type: 'beside'; who: number; object: WhodunitObjectKind }
  | { type: 'alone'; who: number }
  | { type: 'sameRoom'; who: number; other: number }
  | { type: 'apart'; who: number; other: number }
  | { type: 'dir'; who: number; other: number; dir: Compass };

export interface WhodunitObject {
  kind: WhodunitObjectKind;
  /** One cell, or two side by side for the wide pieces of furniture. */
  cells: number[];
}

export interface WhodunitPerson {
  name: string;
  /** Square portrait as a JPEG data URL; a lettered token is drawn without one. */
  photo?: string;
}

export interface WhodunitPuzzle {
  kind: 'whodunit';
  /** The floor plan is square: one person per row and per column. */
  width: number;
  height: number;
  /** Room index per cell. */
  rooms: number[];
  roomKinds: WhodunitRoomKind[];
  objects: WhodunitObject[];
  /** Everyone in the flat. Index 0 is the victim. */
  people: WhodunitPerson[];
  clues: WhodunitClue[];
  /** Cell of each person. */
  solution: number[];
  /** The one person alone in a room with the victim. */
  murderer: number;
}

export type Puzzle =
  | NonogramPuzzle
  | ColorByCodePuzzle
  | MysteryPuzzle
  | FillAPixPuzzle
  | LogipixPuzzle
  | LabymagePuzzle
  | DotsPuzzle
  | WhodunitPuzzle;

/* ---------- Persistence ---------- */


export interface MosaicRecord {
  id: string;
  title: string;
  mode: ModeId;
  createdAt: number;
  updatedAt: number;
  settings: MosaicSettings;
  /** Source image, kept so the mosaic can be re-tuned later. */
  source: Blob;
  sourceWidth: number;
  sourceHeight: number;
  grid: PixelGrid;
  puzzle: Puzzle;
  /** PNG data URL of the pixel art, for the gallery. */
  thumbnail: string;
  /** Background removed from the photo (in original image coordinates). */
  mask?: StoredMask;
  /** Areas of the photo marked as detail (eyes, mouth…), which the converter protects. Same coordinates as `mask`. */
  detail?: StoredMask;
  /** Outlines traced by the line-art network (1 = ink), which "Outline edges" darkens. Same coordinates as `mask`. */
  lineart?: StoredMask;
  /** Cells touched up by hand on top of the automatic pixel art. */
  edits?: CellEdits;
}

export type PaperSize = 'A4' | 'Letter';
export type Orientation = 'portrait' | 'landscape';

/** A saved printed book: its options and the mosaics it holds, in print order. */
export interface BookRecord {
  id: string;
  title: string;
  subtitle: string;
  paper: PaperSize;
  includeSolutions: boolean;
  includeHowTo: boolean;
  includeContents: boolean;
  showRules: boolean;
  /** Ids of the mosaics in the book, in print order. Ids of deleted mosaics are skipped when printing. */
  mosaicIds: string[];
  createdAt: number;
  updatedAt: number;
}
