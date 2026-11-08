import { distance } from '../math';
import type { Handle, MarkerShape, Point, Rect, ShapeEnv } from '../types';
import { drawTextWithHalo } from './common';

export function markerRadius(shape: MarkerShape, env: ShapeEnv): number {
  return Math.max(4, shape.style.radius * env.unit);
}

export function drawMarker(ctx: CanvasRenderingContext2D, shape: MarkerShape, env: ShapeEnv): void {
  const r = markerRadius(shape, env);
  // The sequence is plain colored text: no circle and no chip background.
  drawTextWithHalo(
    ctx,
    String(shape.seq),
    shape.at.x,
    shape.at.y,
    shape.style.color,
    Math.max(10, r * 1.4),
    'center',
    500,
  );

  if (shape.note) {
    drawTextWithHalo(
      ctx,
      shape.note,
      shape.at.x + r + 6 * env.unit,
      shape.at.y,
      shape.style.color,
      shape.style.fontSize * env.unit,
      'left',
    );
  }
}

export function hitMarker(shape: MarkerShape, p: Point, env: ShapeEnv, tol: number): boolean {
  return distance(shape.at, p) <= markerRadius(shape, env) + tol;
}

export function markerHandles(_shape: MarkerShape): Handle[] {
  // No center handle: it used to cover the number text. Drag the marker itself to move it.
  return [];
}

export function markerBounds(shape: MarkerShape, env: ShapeEnv): Rect {
  const r = markerRadius(shape, env);
  return { x: shape.at.x - r, y: shape.at.y - r, w: r * 2, h: r * 2 };
}

export function translateMarker(shape: MarkerShape, dx: number, dy: number): MarkerShape {
  return { ...shape, at: { x: shape.at.x + dx, y: shape.at.y + dy } };
}

export function moveMarkerHandle(shape: MarkerShape, handleId: string, p: Point): MarkerShape {
  if (handleId === 'at') return { ...shape, at: p };
  return shape;
}
