export type Point = { x: number; y: number };

export type Rect = { x: number; y: number; w: number; h: number };

export type DashStyle = 'solid' | 'dash' | 'dot';

export interface ShapeStyle {
  color: string;
  /** line width in du (1 du = image.width / 1000 document px) */
  width: number;
  dash: DashStyle;
  /** 0..1 fill opacity, used by zone and channel */
  fillOpacity: number;
  /** font size in du */
  fontSize: number;
  /** marker circle radius in du */
  radius: number;
}

export type ShapeType = 'line' | 'zone' | 'channel' | 'marker' | 'fib';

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

export type FibAnchor = 'start' | 'end' | 'custom';

export interface FibShape extends ShapeBase {
  type: 'fib';
  a: Point;
  b: Point;
  anchor: FibAnchor;
  c?: Point;
  ratios: number[];
  showLeg: boolean;
}

export type Shape = LineShape | ZoneShape | ChannelShape | MarkerShape | FibShape;

export interface ImageDoc {
  bitmap: ImageBitmap;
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

export interface StyleDefaults extends ShapeStyle {
  arrow: boolean;
  ratios: number[];
  fibAnchor: FibAnchor;
}

export type ToolId = 'select' | 'line' | 'hline' | 'zone' | 'channel' | 'marker' | 'fib';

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
  | { tool: 'fib'; points: Point[]; current: Point };
