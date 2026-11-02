import { distance, unionRect } from '../math';
import type { FibShape, Handle, Point, Rect, ShapeEnv } from '../types';
import { applyStroke, drawChip } from './common';

export interface FibLevel {
  r: number;
  y: number;
}

export function fibAnchorPoint(shape: FibShape): Point {
  if (shape.anchor === 'start') return shape.a;
  if (shape.anchor === 'custom' && shape.c) return shape.c;
  return shape.b;
}

export function fibLevels(shape: FibShape): FibLevel[] {
  const delta = shape.a.y - shape.b.y;
  const anchorY = fibAnchorPoint(shape).y;
  return shape.ratios.map((r) => ({ r, y: anchorY - r * delta }));
}

export function formatRatio(r: number): string {
  if (r === 1) return '1× MM';
  if (r === 2) return '2× 翻倍';
  const text = Number.isInteger(r) ? String(r) : String(Number(r.toFixed(3)));
  return `${text}×`;
}

export function drawFib(ctx: CanvasRenderingContext2D, shape: FibShape, env: ShapeEnv): void {
  const levels = fibLevels(shape);
  const fontPx = shape.style.fontSize * env.unit;

  if (shape.showLeg && distance(shape.a, shape.b) > 0.5) {
    applyStroke(ctx, { ...shape.style, dash: 'solid' }, env, 1);
    ctx.beginPath();
    ctx.moveTo(shape.a.x, shape.a.y);
    ctx.lineTo(shape.b.x, shape.b.y);
    ctx.stroke();
  }

  // anchor marker
  const anchor = fibAnchorPoint(shape);
  ctx.save();
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 3.5 * env.unit, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
  ctx.fill();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(1, 1.2 / env.scale);
  ctx.stroke();
  ctx.restore();

  if (levels.length === 0) return;

  ctx.save();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(shape.style.width * env.unit, 0.8 / env.scale);
  ctx.setLineDash([Math.max(6 * env.unit, 3 / env.scale), Math.max(4 * env.unit, 3 / env.scale)]);
  for (const level of levels) {
    ctx.beginPath();
    ctx.moveTo(0, level.y);
    ctx.lineTo(env.width, level.y);
    ctx.stroke();
  }
  ctx.restore();

  let lastLabelY = Number.NaN;
  for (const level of levels) {
    if (Number.isFinite(lastLabelY) && Math.abs(level.y - lastLabelY) < fontPx * 1.25) continue;
    drawChip(
      ctx,
      formatRatio(level.r),
      env.width - 8 * env.unit,
      level.y,
      'right',
      shape.style.color,
      fontPx,
      env.unit,
    );
    lastLabelY = level.y;
  }

  if (shape.label) {
    const mid = { x: (shape.a.x + shape.b.x) / 2, y: (shape.a.y + shape.b.y) / 2 };
    drawChip(ctx, shape.label, mid.x, mid.y - 14 * env.unit, 'left', shape.style.color, fontPx, env.unit);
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
  for (const level of fibLevels(shape)) {
    if (Math.abs(p.y - level.y) <= tol) return true;
  }
  return false;
}

export function fibHandles(shape: FibShape): Handle[] {
  const handles: Handle[] = [
    { id: 'a', point: shape.a, cursor: 'crosshair' },
    { id: 'b', point: shape.b, cursor: 'crosshair' },
  ];
  if (shape.anchor === 'custom' && shape.c) {
    handles.push({ id: 'c', point: shape.c, cursor: 'move' });
  }
  return handles;
}

export function fibBounds(shape: FibShape, env: ShapeEnv): Rect {
  const x = Math.min(shape.a.x, shape.b.x);
  const y = Math.min(shape.a.y, shape.b.y);
  let rect: Rect = {
    x,
    y,
    w: Math.abs(shape.b.x - shape.a.x),
    h: Math.abs(shape.b.y - shape.a.y),
  };
  for (const level of fibLevels(shape)) {
    rect = unionRect(rect, { x: 0, y: level.y, w: env.width, h: 0 });
  }
  return rect;
}

export function translateFib(shape: FibShape, dx: number, dy: number): FibShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
    c: shape.c ? { x: shape.c.x + dx, y: shape.c.y + dy } : shape.c,
  };
}

export function moveFibHandle(shape: FibShape, handleId: string, p: Point): FibShape {
  if (handleId === 'a') return { ...shape, a: p };
  if (handleId === 'b') return { ...shape, b: p };
  if (handleId === 'c') return { ...shape, anchor: 'custom', c: p };
  return shape;
}
