import { rectContains, rectFromPoints } from '../math';
import type { Handle, Point, Rect, ShapeEnv, ZoneShape } from '../types';
import { applyStroke, beginFill, dragRectHandle, drawChip, endFill, rectHandles } from './common';

export function zoneRect(shape: ZoneShape): Rect {
  return rectFromPoints(shape.a, shape.b);
}

export function drawZone(ctx: CanvasRenderingContext2D, shape: ZoneShape, env: ShapeEnv): void {
  const r = zoneRect(shape);
  beginFill(ctx, shape.style);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  endFill(ctx);
  if (shape.style.width > 0) {
    applyStroke(ctx, shape.style, env, 1);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }

  if (shape.label) {
    drawChip(ctx, shape.label, r.x + 6 * env.unit, r.y + 6 * env.unit + shape.style.fontSize * env.unit * 0.5, 'left', shape.style.color, shape.style.fontSize * env.unit, env.unit);
  }
}

export function hitZone(shape: ZoneShape, p: Point, _env: ShapeEnv, tol: number): boolean {
  const r = zoneRect(shape);
  if (rectContains(r, p)) return true;
  return (
    p.x >= r.x - tol &&
    p.x <= r.x + r.w + tol &&
    p.y >= r.y - tol &&
    p.y <= r.y + r.h + tol
  );
}

export function zoneHandles(shape: ZoneShape): Handle[] {
  return rectHandles(zoneRect(shape));
}

export function zoneBounds(shape: ZoneShape): Rect {
  return zoneRect(shape);
}

export function translateZone(shape: ZoneShape, dx: number, dy: number): ZoneShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveZoneHandle(shape: ZoneShape, handleId: string, p: Point): ZoneShape {
  const [a, b] = dragRectHandle(zoneRect(shape), handleId, p);
  return { ...shape, a, b };
}
