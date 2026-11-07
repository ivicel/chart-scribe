import type { ShapeEnv, ShapeStyle } from '../types';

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
  ctx.beginPath();
  ctx.roundRect(left - padX, y - fontPx / 2 - padY, textW + padX * 2, fontPx + padY * 2, 3 * unit);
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
