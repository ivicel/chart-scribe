import type { Handle, Point, Rect, ShapeEnv, TextShape } from '../types';
import { FONT_FAMILY } from './common';

export const TEXT_FONT_WEIGHT = 400;
export const TEXT_LINE_HEIGHT = 1.35;

let measureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext !== undefined) return measureContext;
  if (typeof document === 'undefined') {
    measureContext = null;
  } else {
    try {
      measureContext = document.createElement('canvas').getContext('2d');
    } catch {
      measureContext = null;
    }
  }
  return measureContext;
}

/**
 * Rough advance-width estimate for environments without a canvas (unit tests,
 * SSR). Only used when `measureText` is unavailable; the browser always
 * measures with the real font.
 */
function estimateTextWidth(text: string, fontPx: number): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x2e80) width += fontPx;
    else if (ch === ' ') width += fontPx * 0.3;
    else if ('ilI.,:;!|\'`'.includes(ch)) width += fontPx * 0.3;
    else if (code >= 48 && code <= 57) width += fontPx * 0.58;
    else if (ch >= 'A' && ch <= 'Z') width += fontPx * 0.68;
    else width += fontPx * 0.56;
  }
  return width;
}

export function textWidth(text: string, fontPx: number): number {
  if (!text) return 0;
  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = `${TEXT_FONT_WEIGHT} ${fontPx}px ${FONT_FAMILY}`;
    return ctx.measureText(text).width;
  }
  return estimateTextWidth(text, fontPx);
}

export interface TextLayout {
  fontPx: number;
  lineHeight: number;
  lines: string[];
  width: number;
  height: number;
  /** background padding in document px (0 when there is no background) */
  pad: number;
}

export function textLayout(shape: TextShape, env: ShapeEnv): TextLayout {
  const fontPx = Math.max(8, shape.style.fontSize * env.unit);
  const lineHeight = fontPx * TEXT_LINE_HEIGHT;
  const lines = shape.text.split(/\r?\n/);
  const width = lines.reduce((widest, line) => Math.max(widest, textWidth(line, fontPx)), 0);
  const height = Math.max(1, lines.length) * lineHeight;
  // A background uses the existing fill-opacity control (0 = plain text).
  const pad = shape.style.fillOpacity > 0 ? fontPx * 0.22 : 0;
  return { fontPx, lineHeight, lines, width, height, pad };
}

/**
 * Text notes are plain colored text. `fillOpacity` optionally paints a
 * translucent plate behind the text so notes stay readable on busy charts.
 */
export function drawTextNote(ctx: CanvasRenderingContext2D, shape: TextShape, env: ShapeEnv): void {
  if (!shape.text) return;
  const layout = textLayout(shape, env);
  const x = shape.at.x;
  const y = shape.at.y;

  if (layout.pad > 0) {
    ctx.save();
    ctx.globalAlpha *= shape.style.fillOpacity;
    ctx.fillStyle = shape.style.color;
    ctx.fillRect(x - layout.pad, y - layout.pad, layout.width + layout.pad * 2, layout.height + layout.pad * 2);
    ctx.restore();
  }

  ctx.save();
  ctx.font = `${TEXT_FONT_WEIGHT} ${layout.fontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = shape.style.color;
  layout.lines.forEach((line, index) => {
    if (line) ctx.fillText(line, x, y + index * layout.lineHeight);
  });
  ctx.restore();
}

export function hitTextNote(shape: TextShape, p: Point, env: ShapeEnv, tol: number): boolean {
  const layout = textLayout(shape, env);
  const pad = layout.pad + tol;
  const left = shape.at.x - pad;
  const top = shape.at.y - pad;
  const right = Math.max(shape.at.x + layout.width, shape.at.x + 8 * env.unit) + pad;
  const bottom = shape.at.y + layout.height + pad;
  return p.x >= left && p.x <= right && p.y >= top && p.y <= bottom;
}

export function textHandles(_shape: TextShape): Handle[] {
  // Drag the note itself to move it; there are no extra handles to obscure the text.
  return [];
}

export function textBounds(shape: TextShape, env: ShapeEnv): Rect {
  const layout = textLayout(shape, env);
  const width = Math.max(layout.width, 8 * env.unit);
  return {
    x: shape.at.x - layout.pad,
    y: shape.at.y - layout.pad,
    w: width + layout.pad * 2,
    h: layout.height + layout.pad * 2,
  };
}

export function translateTextNote(shape: TextShape, dx: number, dy: number): TextShape {
  return { ...shape, at: { x: shape.at.x + dx, y: shape.at.y + dy } };
}

export function moveTextHandle(shape: TextShape, _handleId: string, _p: Point): TextShape {
  return shape;
}
