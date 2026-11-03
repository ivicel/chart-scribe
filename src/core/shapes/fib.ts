import { distance, rectFromPoints, unionRect } from '../math';
import type { FibShape, Handle, Point, Rect, ShapeEnv } from '../types';
import { applyStroke, beginFill, drawChip, endFill } from './common';

export interface FibLevel {
  r: number;
  y: number;
}

/** The second corner is both the end of the leg and the projection anchor. */
export function fibAnchorPoint(shape: FibShape): Point {
  return shape.b;
}

export function fibLevels(shape: FibShape): FibLevel[] {
  const delta = shape.a.y - shape.b.y;
  return shape.ratios.map((r) => ({ r, y: shape.b.y - r * delta }));
}

export function fibRect(shape: FibShape): Rect {
  return rectFromPoints(shape.a, shape.b);
}

/** ratio multiplier -> "30%" */
export function formatRatio(r: number): string {
  const percent = r * 100;
  const text = Number.isInteger(percent) ? String(percent) : String(Number(percent.toFixed(1)));
  return `${text}%`;
}

export function drawFib(ctx: CanvasRenderingContext2D, shape: FibShape, env: ShapeEnv): void {
  const rect = fibRect(shape);
  const unit = env.unit;
  if (rect.w < 0.5 || rect.h < 0.5) return;

  const levels = fibLevels(shape);
  const fontPx = shape.style.fontSize * unit;
  const left = rect.x;
  const right = rect.x + rect.w;
  const top = rect.y;
  const bottom = rect.y + rect.h;
  const levelYs = levels.map((level) => level.y);
  const outerTop = Math.min(top, ...levelYs);
  const outerBottom = Math.max(bottom, ...levelYs);

  // measured leg box
  beginFill(ctx, shape.style);
  ctx.fillRect(left, top, rect.w, rect.h);
  endFill(ctx);

  // one dashed box wraps the measured leg and every projected level
  ctx.save();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(shape.style.width * unit * 0.55, 0.8 / env.scale);
  ctx.setLineDash([Math.max(4 * unit, 3 / env.scale), Math.max(4 * unit, 3 / env.scale)]);
  ctx.strokeRect(left, outerTop, rect.w, outerBottom - outerTop);
  ctx.restore();

  // levels
  ctx.save();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(shape.style.width * unit, 0.8 / env.scale);
  ctx.setLineDash([Math.max(6 * unit, 3 / env.scale), Math.max(4 * unit, 3 / env.scale)]);
  for (const level of levels) {
    ctx.beginPath();
    ctx.moveTo(left, level.y);
    ctx.lineTo(right, level.y);
    ctx.stroke();
  }
  ctx.restore();

  // leg
  if (shape.showLeg && distance(shape.a, shape.b) > 0.5) {
    applyStroke(ctx, { ...shape.style, dash: 'solid' }, env, 1);
    ctx.beginPath();
    ctx.moveTo(shape.a.x, shape.a.y);
    ctx.lineTo(shape.b.x, shape.b.y);
    ctx.stroke();
  }

  // anchor
  ctx.save();
  ctx.beginPath();
  ctx.arc(shape.b.x, shape.b.y, 3.5 * unit, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
  ctx.fill();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(1, 1.2 / env.scale);
  ctx.stroke();
  ctx.restore();

  // percentage labels inside the right edge
  let lastLabelY = Number.NaN;
  for (const level of levels) {
    if (Number.isFinite(lastLabelY) && Math.abs(level.y - lastLabelY) < fontPx * 1.25) continue;
    drawChip(
      ctx,
      formatRatio(level.r),
      right - 6 * unit,
      level.y,
      'right',
      shape.style.color,
      fontPx,
      unit,
    );
    lastLabelY = level.y;
  }

  if (shape.label) {
    drawChip(
      ctx,
      shape.label,
      left + 6 * unit,
      top + 6 * unit + fontPx * 0.5,
      'left',
      shape.style.color,
      fontPx,
      unit,
    );
  }
}

export function hitFib(shape: FibShape, p: Point, _env: ShapeEnv, tol: number): boolean {
  if (distance(shape.a, shape.b) > 0.5) {
    const ab = { x: shape.b.x - shape.a.x, y: shape.b.y - shape.a.y };
    const len2 = ab.x * ab.x + ab.y * ab.y;
    if (len2 > 0) {
      const t = Math.max(0, Math.min(1, ((p.x - shape.a.x) * ab.x + (p.y - shape.a.y) * ab.y) / len2));
      const proj = { x: shape.a.x + ab.x * t, y: shape.a.y + ab.y * t };
      if (distance(p, proj) <= tol) return true;
    }
  }
  const rect = fibRect(shape);
  if (p.x < rect.x - tol || p.x > rect.x + rect.w + tol) return false;
  for (const level of fibLevels(shape)) {
    if (Math.abs(p.y - level.y) <= tol) return true;
  }
  return false;
}

export function fibHandles(shape: FibShape): Handle[] {
  return [
    { id: 'a', point: shape.a, cursor: 'crosshair' },
    { id: 'b', point: shape.b, cursor: 'crosshair' },
  ];
}

export function fibBounds(shape: FibShape, _env: ShapeEnv): Rect {
  const rect = fibRect(shape);
  let result = rect;
  for (const level of fibLevels(shape)) {
    result = unionRect(result, { x: rect.x, y: level.y, w: rect.w, h: 0 });
  }
  return result;
}

export function translateFib(shape: FibShape, dx: number, dy: number): FibShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveFibHandle(shape: FibShape, handleId: string, p: Point): FibShape {
  if (handleId === 'a') return { ...shape, a: p };
  if (handleId === 'b') return { ...shape, b: p };
  return shape;
}
