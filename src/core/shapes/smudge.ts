import { distToSegment, distance } from '../math';
import type { Handle, Point, Rect, ShapeEnv, SmudgeShape } from '../types';

/**
 * Freehand covering brush. `style.width` is the brush diameter in du.
 * The shape is kept below annotations by the store (see addShape).
 */
export function drawSmudge(
  ctx: CanvasRenderingContext2D,
  shape: SmudgeShape,
  env: ShapeEnv,
): void {
  const points = shape.points;
  if (points.length === 0) return;
  const diameter = Math.max(shape.style.width * env.unit, 1 / env.scale);
  const radius = diameter / 2;

  ctx.save();
  ctx.fillStyle = shape.style.color;
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = diameter;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 1) {
    const p = points[0]!;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);
    for (let i = 1; i < points.length; i += 1) {
      const p = points[i]!;
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function hitSmudge(
  shape: SmudgeShape,
  p: Point,
  env: ShapeEnv,
  tol: number,
): boolean {
  const points = shape.points;
  if (points.length === 0) return false;
  const radius = Math.max(shape.style.width * env.unit, 1 / env.scale) / 2 + tol;
  if (points.length === 1) return distance(points[0]!, p) <= radius;
  for (let i = 1; i < points.length; i += 1) {
    if (distToSegment(p, points[i - 1]!, points[i]!) <= radius) return true;
  }
  return false;
}

export function smudgeHandles(_shape: SmudgeShape): Handle[] {
  return [];
}

export function smudgeBounds(shape: SmudgeShape, env: ShapeEnv): Rect {
  const points = shape.points;
  if (points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const half = Math.max(shape.style.width * env.unit, 1 / env.scale) / 2;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    x: minX - half,
    y: minY - half,
    w: maxX - minX + half * 2,
    h: maxY - minY + half * 2,
  };
}

export function translateSmudge(shape: SmudgeShape, dx: number, dy: number): SmudgeShape {
  return {
    ...shape,
    points: shape.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  };
}

export function moveSmudgeHandle(shape: SmudgeShape, _handleId: string, _p: Point): SmudgeShape {
  return shape;
}
