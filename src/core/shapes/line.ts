import { clamp, clipRayToRect, distToSegment, normalize, sub } from '../math';
import type { Handle, LineShape, Point, Rect, ShapeEnv } from '../types';
import { applyStroke, drawArrowHead, drawChip } from './common';

function lineEndpoints(shape: LineShape, env: ShapeEnv): [Point, Point] | null {
  if (shape.horizontal) {
    return [
      { x: 0, y: shape.a.y },
      { x: env.width, y: shape.a.y },
    ];
  }
  const rect: Rect = { x: 0, y: 0, w: env.width, h: env.height };
  const both = shape.extendLeft && shape.extendRight;
  if (both) return clipRayToRect(shape.a, sub(shape.b, shape.a), -Infinity, Infinity, rect);
  if (shape.extendRight) return clipRayToRect(shape.a, sub(shape.b, shape.a), 0, Infinity, rect);
  if (shape.extendLeft) return clipRayToRect(shape.b, sub(shape.a, shape.b), 0, Infinity, rect);
  return [shape.a, shape.b];
}

export function drawLine(ctx: CanvasRenderingContext2D, shape: LineShape, env: ShapeEnv): void {
  const ends = lineEndpoints(shape, env);
  if (!ends) return;
  const [p1, p2] = ends;
  applyStroke(ctx, shape.style, env, 1);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();

  if (shape.arrow) {
    drawArrowHead(ctx, p1, p2, env, shape.style.color);
  }

  if (shape.label) {
    const fontPx = shape.style.fontSize * env.unit;
    if (shape.horizontal) {
      drawChip(ctx, shape.label, 8 * env.unit, shape.a.y - 10 * env.unit, 'left', shape.style.color, fontPx, env.unit);
    } else {
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const dir = normalize(sub(p2, p1));
      drawChip(ctx, shape.label, mid.x - dir.y * 12 * env.unit, mid.y + dir.x * 12 * env.unit, 'left', shape.style.color, fontPx, env.unit);
    }
  }
}

export function hitLine(shape: LineShape, p: Point, env: ShapeEnv, tol: number): boolean {
  if (shape.horizontal) return Math.abs(p.y - shape.a.y) <= tol;
  const ends = lineEndpoints(shape, env);
  if (!ends) return false;
  return distToSegment(p, ends[0], ends[1]) <= tol;
}

export function lineHandles(shape: LineShape, env: ShapeEnv): Handle[] {
  if (shape.horizontal) {
    return [{ id: 'a', point: { x: clamp(shape.a.x, 0, env.width), y: shape.a.y }, cursor: 'ns-resize' }];
  }
  return [
    { id: 'a', point: shape.a, cursor: 'crosshair' },
    { id: 'b', point: shape.b, cursor: 'crosshair' },
  ];
}

export function lineBounds(shape: LineShape, env: ShapeEnv): Rect {
  if (shape.horizontal) return { x: 0, y: shape.a.y, w: env.width, h: 0 };
  const x = Math.min(shape.a.x, shape.b.x);
  const y = Math.min(shape.a.y, shape.b.y);
  return { x, y, w: Math.abs(shape.a.x - shape.b.x), h: Math.abs(shape.a.y - shape.b.y) };
}

export function translateLine(shape: LineShape, dx: number, dy: number): LineShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveLineHandle(shape: LineShape, handleId: string, p: Point): LineShape {
  if (handleId === 'a') {
    if (shape.horizontal) return { ...shape, a: { x: shape.a.x, y: p.y }, b: { x: shape.b.x, y: p.y } };
    return { ...shape, a: p };
  }
  if (handleId === 'b') {
    if (shape.horizontal) return { ...shape, a: { x: shape.a.x, y: p.y }, b: { x: shape.b.x, y: p.y } };
    return { ...shape, b: p };
  }
  return shape;
}
