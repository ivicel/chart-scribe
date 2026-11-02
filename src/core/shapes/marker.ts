import { distance } from '../math';
import type { Handle, MarkerShape, Point, Rect, ShapeEnv } from '../types';
import { drawTextWithHalo } from './common';

export function markerRadius(shape: MarkerShape, env: ShapeEnv): number {
  return Math.max(4, shape.style.radius * env.unit);
}

export function drawMarker(ctx: CanvasRenderingContext2D, shape: MarkerShape, env: ShapeEnv): void {
  const r = markerRadius(shape, env);
  ctx.beginPath();
  ctx.arc(shape.at.x, shape.at.y, r, 0, Math.PI * 2);
  ctx.fillStyle = shape.style.color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.5 / env.scale);
  ctx.strokeStyle = 'rgba(5, 7, 11, 0.55)';
  ctx.stroke();

  const text = String(shape.seq);
  const digits = text.length;
  const factor = digits >= 3 ? 0.62 : digits === 2 ? 0.8 : 0.95;
  ctx.save();
  ctx.font = `700 ${r * factor}px "Segoe UI", "Microsoft YaHei", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, shape.at.x, shape.at.y + r * 0.02);
  ctx.restore();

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

export function markerHandles(shape: MarkerShape): Handle[] {
  return [{ id: 'at', point: shape.at, cursor: 'move' }];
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
