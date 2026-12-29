import type { Handle, Point, Rect, ShapeEnv, ShapeStyle } from '../types';

export const FONT_FAMILY = '"Segoe UI", "Microsoft YaHei", system-ui, -apple-system, sans-serif';

export function dashArray(style: ShapeStyle, env: ShapeEnv): number[] {
  const u = env.unit;
  const min = 1 / env.scale;
  if (style.dash === 'dash') {
    return [Math.max(6 * u, min * 3), Math.max(4 * u, min * 2)];
  }
  if (style.dash === 'dot') {
    return [Math.max(1.6 * u, min), Math.max(3.4 * u, min * 2)];
  }
  return [];
}

export function applyStroke(
  ctx: CanvasRenderingContext2D,
  style: ShapeStyle,
  env: ShapeEnv,
  minScreenPx = 1,
): void {
  ctx.strokeStyle = style.color;
  ctx.lineWidth = Math.max(style.width * env.unit, minScreenPx / env.scale);
  ctx.setLineDash(dashArray(style, env));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export function beginFill(ctx: CanvasRenderingContext2D, style: ShapeStyle): void {
  ctx.save();
  ctx.globalAlpha = style.alpha * style.fillOpacity;
  ctx.fillStyle = style.color;
}

export function endFill(ctx: CanvasRenderingContext2D): void {
  ctx.restore();
}

/**
 * Rounded-rectangle path without `ctx.roundRect`: older WKWebView builds
 * (macOS 12 / Safari 15) lack that method and would throw while rendering.
 */
export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: 'left' | 'right' | 'center',
  color: string,
  fontPx: number,
  unit: number,
): void {
  if (!text) return;
  const padX = 3.5 * unit;
  const padY = 2 * unit;
  ctx.save();
  ctx.font = `600 ${fontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const textW = ctx.measureText(text).width;
  const left = align === 'left' ? x : align === 'right' ? x - textW : x - textW / 2;
  ctx.fillStyle = 'rgba(8, 10, 14, 0.74)';
  roundedRectPath(ctx, left - padX, y - fontPx / 2 - padY, textW + padX * 2, fontPx + padY * 2, 3 * unit);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawTextWithHalo(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontPx: number,
  align: CanvasTextAlign = 'left',
  weight = 600,
): void {
  ctx.save();
  ctx.font = `${weight} ${fontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(5, 7, 11, 0.82)';
  ctx.lineWidth = Math.max(fontPx * 0.28, 1);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Plain filled text with no outline/halo. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontPx: number,
  align: CanvasTextAlign = 'left',
  weight = 600,
): void {
  ctx.save();
  ctx.font = `${weight} ${fontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  env: ShapeEnv,
  color: string,
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return;
  const ux = dx / len;
  const uy = dy / len;
  const size = 9 * env.unit;
  const half = 4.5 * env.unit;
  const baseX = to.x - ux * size;
  const baseY = to.y - uy * size;
  const nx = -uy;
  const ny = ux;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(baseX + nx * half, baseY + ny * half);
  ctx.lineTo(baseX - nx * half, baseY - ny * half);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Eight handles around a rectangle: four corners plus four edge midpoints. */
export function rectHandles(rect: Rect): Handle[] {
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.w;
  const y1 = rect.y + rect.h;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return [
    { id: 'nw', point: { x: x0, y: y0 }, cursor: 'pointer' },
    { id: 'n', point: { x: cx, y: y0 }, cursor: 'pointer' },
    { id: 'ne', point: { x: x1, y: y0 }, cursor: 'pointer' },
    { id: 'e', point: { x: x1, y: cy }, cursor: 'pointer' },
    { id: 'se', point: { x: x1, y: y1 }, cursor: 'pointer' },
    { id: 's', point: { x: cx, y: y1 }, cursor: 'pointer' },
    { id: 'sw', point: { x: x0, y: y1 }, cursor: 'pointer' },
    { id: 'w', point: { x: x0, y: cy }, cursor: 'pointer' },
  ];
}

/**
 * Move the side(s) named by a rect handle id to `p`, enforcing a minimum size.
 * Returns the two stored corners (kept in the same orientation as the rect).
 */
export function dragRectHandle(rect: Rect, handleId: string, p: Point): [Point, Point] {
  let x0 = rect.x;
  let y0 = rect.y;
  let x1 = rect.x + rect.w;
  let y1 = rect.y + rect.h;

  if (handleId.includes('w')) x0 = p.x;
  if (handleId.includes('e')) x1 = p.x;
  if (handleId.includes('n')) y0 = p.y;
  if (handleId.includes('s')) y1 = p.y;

  const minSize = 1;
  if (Math.abs(x1 - x0) < minSize) x1 = x0 + minSize;
  if (Math.abs(y1 - y0) < minSize) y1 = y0 + minSize;

  return [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
  ];
}
