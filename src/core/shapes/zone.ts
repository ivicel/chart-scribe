import { rectContains, rectFromPoints } from '../math';
import type { Handle, Point, Rect, ShapeEnv, ZoneShape } from '../types';
import { applyStroke, beginFill, drawChip, endFill } from './common';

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
  const r = zoneRect(shape);
  const x0 = r.x;
  const y0 = r.y;
  const x1 = r.x + r.w;
  const y1 = r.y + r.h;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return [
    { id: 'nw', point: { x: x0, y: y0 }, cursor: 'nwse-resize' },
    { id: 'n', point: { x: cx, y: y0 }, cursor: 'ns-resize' },
    { id: 'ne', point: { x: x1, y: y0 }, cursor: 'nesw-resize' },
    { id: 'e', point: { x: x1, y: cy }, cursor: 'ew-resize' },
    { id: 'se', point: { x: x1, y: y1 }, cursor: 'nwse-resize' },
    { id: 's', point: { x: cx, y: y1 }, cursor: 'ns-resize' },
    { id: 'sw', point: { x: x0, y: y1 }, cursor: 'nesw-resize' },
    { id: 'w', point: { x: x0, y: cy }, cursor: 'ew-resize' },
  ];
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
  const r = zoneRect(shape);
  let x0 = r.x;
  let y0 = r.y;
  let x1 = r.x + r.w;
  let y1 = r.y + r.h;

  if (handleId.includes('w')) x0 = p.x;
  if (handleId.includes('e')) x1 = p.x;
  if (handleId.includes('n')) y0 = p.y;
  if (handleId.includes('s')) y1 = p.y;

  const minSize = 1;
  if (Math.abs(x1 - x0) < minSize) x1 = x0 + minSize;
  if (Math.abs(y1 - y0) < minSize) y1 = y0 + minSize;

  return { ...shape, a: { x: x0, y: y0 }, b: { x: x1, y: y1 } };
}
