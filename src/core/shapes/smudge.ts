import { rectFromPoints } from '../math';
import type { Handle, Point, Rect, ShapeEnv, SmudgeShape } from '../types';
import { dragRectHandle, rectHandles } from './common';

export function smudgeRect(shape: SmudgeShape): Rect {
  return rectFromPoints(shape.a, shape.b);
}

/**
 * Rectangular covering mask. Painted with the shape color at `style.alpha`;
 * the store keeps smudges below annotations (see addShape).
 */
export function drawSmudge(
  ctx: CanvasRenderingContext2D,
  shape: SmudgeShape,
  _env: ShapeEnv,
): void {
  const r = smudgeRect(shape);
  ctx.save();
  ctx.fillStyle = shape.style.color;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();
}

export function hitSmudge(
  shape: SmudgeShape,
  p: Point,
  _env: ShapeEnv,
  tol: number,
): boolean {
  const r = smudgeRect(shape);
  return (
    p.x >= r.x - tol &&
    p.x <= r.x + r.w + tol &&
    p.y >= r.y - tol &&
    p.y <= r.y + r.h + tol
  );
}

export function smudgeHandles(shape: SmudgeShape): Handle[] {
  return rectHandles(smudgeRect(shape));
}

export function smudgeBounds(shape: SmudgeShape, _env: ShapeEnv): Rect {
  return smudgeRect(shape);
}

export function translateSmudge(shape: SmudgeShape, dx: number, dy: number): SmudgeShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveSmudgeHandle(shape: SmudgeShape, handleId: string, p: Point): SmudgeShape {
  const [a, b] = dragRectHandle(smudgeRect(shape), handleId, p);
  return { ...shape, a, b };
}
