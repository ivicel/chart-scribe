import type {
  ChannelShape,
  FibShape,
  LineShape,
  MarkerShape,
  Point,
  ShapeStyle,
  SmudgeShape,
  TextShape,
  ZoneShape,
} from './types';

let idCounter = 0;

export function newId(prefix = 's'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}${idCounter.toString(36)}`;
}

export function copyStyle(style: ShapeStyle): ShapeStyle {
  return { ...style };
}

export function makeLine(
  a: Point,
  b: Point,
  style: ShapeStyle,
  options: { horizontal?: boolean; extendLeft?: boolean; extendRight?: boolean; arrow?: boolean } = {},
): LineShape {
  return {
    id: newId('ln'),
    type: 'line',
    a,
    b,
    horizontal: options.horizontal ?? false,
    extendLeft: options.extendLeft ?? false,
    extendRight: options.extendRight ?? false,
    arrow: options.arrow ?? false,
    style: copyStyle(style),
  };
}

export function makeZone(a: Point, b: Point, style: ShapeStyle): ZoneShape {
  return { id: newId('zn'), type: 'zone', a, b, style: copyStyle(style) };
}

export function makeChannel(a: Point, b: Point, width: number, style: ShapeStyle): ChannelShape {
  return { id: newId('ch'), type: 'channel', a, b, width, style: copyStyle(style) };
}

export function makeMarker(at: Point, seq: number, style: ShapeStyle): MarkerShape {
  return { id: newId('mk'), type: 'marker', at, seq, style: copyStyle(style) };
}

export function makeSmudge(a: Point, b: Point, style: ShapeStyle): SmudgeShape {
  return {
    id: newId('sm'),
    type: 'smudge',
    a,
    b,
    style: copyStyle(style),
  };
}

export function makeText(at: Point, text: string, style: ShapeStyle): TextShape {
  return { id: newId('tx'), type: 'text', at, text, style: copyStyle(style) };
}

export function makeFib(
  a: Point,
  b: Point,
  ratios: number[],
  style: ShapeStyle,
): FibShape {
  return {
    id: newId('fb'),
    type: 'fib',
    a,
    b,
    ratios: [...ratios],
    showLeg: false,
    style: copyStyle(style),
  };
}
