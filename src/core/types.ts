export type Point = { x: number; y: number };

export type Rect = { x: number; y: number; w: number; h: number };

export type DashStyle = 'solid' | 'dash' | 'dot';

export interface ShapeStyle {
  color: string;
  /** 0..1 stroke / text opacity */
  alpha: number;
  /** line width in du (1 du = image.width / 1000 document px) */
  width: number;
  dash: DashStyle;
  /** 0..1 fill opacity, multiplied with alpha */
  fillOpacity: number;
  /** font size in du */
  fontSize: number;
  /** marker circle radius in du */
  radius: number;
}

export type ShapeType = 'line' | 'zone' | 'channel' | 'marker' | 'fib' | 'smudge';

export interface ShapeBase {
  id: string;
  type: ShapeType;
  style: ShapeStyle;
  label?: string;
}

export interface LineShape extends ShapeBase {
  type: 'line';
  a: Point;
  b: Point;
  /** horizontal lines span the full image width and only use a.y */
  horizontal: boolean;
  extendLeft: boolean;
  extendRight: boolean;
  arrow: boolean;
}

export interface ZoneShape extends ShapeBase {
  type: 'zone';
  a: Point;
  b: Point;
}

export interface ChannelShape extends ShapeBase {
  type: 'channel';
  a: Point;
  b: Point;
  /** signed perpendicular offset of the parallel line, in document px */
  width: number;
}

export interface MarkerShape extends ShapeBase {
  type: 'marker';
  at: Point;
  seq: number;
  note?: string;
}

export interface FibShape extends ShapeBase {
  type: 'fib';
  /** leg start (0%), box top-left or bottom-left */
  a: Point;
  /** leg end (100%), box bottom-right or top-right */
  b: Point;
  /** positions from a (0) to b (1); values above 1 extend beyond the end */
  ratios: number[];
  showLeg: boolean;
}

/** Freehand covering brush. Painted below annotations to hide image text. */
export interface SmudgeShape extends ShapeBase {
  type: 'smudge';
  points: Point[];
}

export type Shape = LineShape | ZoneShape | ChannelShape | MarkerShape | FibShape | SmudgeShape;

/**
 * Decoded image ready to be drawn. `ImageBitmap` is preferred; canvas is the
 * fallback for WebViews without a working `createImageBitmap`. Both are valid
 * `CanvasImageSource`s.
 */
export type ImageSource = ImageBitmap | HTMLCanvasElement;

export interface ImageDoc {
  bitmap: ImageSource;
  width: number;
  height: number;
  name: string;
  mime: string;
}

export interface Viewport {
  /** screen css px per document px */
  scale: number;
  x: number;
  y: number;
}

export type DrawToolId = 'line' | 'hline' | 'zone' | 'channel' | 'marker' | 'fib' | 'smudge';

export interface StyleDefaults extends ShapeStyle {
  arrow: boolean;
  ratios: number[];
  /** border width for new zones; 0 means fill only */
  zoneBorderWidth: number;
  /** border width for new channels; 0 means fill only */
  channelBorderWidth: number;
  /** brush diameter for new smudges, in du */
  brushWidth: number;
  /** last picked color per drawing tool */
  toolColors: Record<DrawToolId, string>;
}

export type ToolId = 'select' | DrawToolId;

export interface ShapeEnv {
  /** document px per du */
  unit: number;
  /** screen px per document px */
  scale: number;
  width: number;
  height: number;
}

export interface Handle {
  id: string;
  point: Point;
  cursor: string;
}

export type Draft =
  | { tool: 'line'; start: Point; current: Point }
  | { tool: 'hline'; y: number }
  | { tool: 'zone'; start: Point; current: Point }
  | { tool: 'channel'; points: Point[]; current: Point }
  | { tool: 'fib'; start: Point; current: Point }
  | { tool: 'smudge'; points: Point[] };
