import { add, distance, dot, length, midpoint, mul, normalize, perp, sub } from '../math';
import type { ChannelShape, Handle, Point, Rect, ShapeEnv } from '../types';
import { applyStroke, beginFill, drawChip, endFill } from './common';

export function channelNormal(shape: ChannelShape): Point {
  return normalize(perp(sub(shape.b, shape.a)));
}

export interface ChannelQuad {
  p1: Point;
  p2: Point;
  q1: Point;
  q2: Point;
}

export function channelQuad(shape: ChannelShape): ChannelQuad | null {
  if (distance(shape.a, shape.b) < 1e-6) return null;
  const n = channelNormal(shape);
  return {
    p1: shape.a,
    p2: shape.b,
    q1: add(shape.a, mul(n, shape.width)),
    q2: add(shape.b, mul(n, shape.width)),
  };
}

export function drawChannel(ctx: CanvasRenderingContext2D, shape: ChannelShape, env: ShapeEnv): void {
  const quad = channelQuad(shape);
  if (!quad) return;
  const wide = Math.abs(shape.width) >= 1;

  if (wide) {
    beginFill(ctx, shape.style);
    ctx.beginPath();
    ctx.moveTo(quad.p1.x, quad.p1.y);
    ctx.lineTo(quad.p2.x, quad.p2.y);
    ctx.lineTo(quad.q2.x, quad.q2.y);
    ctx.lineTo(quad.q1.x, quad.q1.y);
    ctx.closePath();
    ctx.fill();
    endFill(ctx);
  }

  if (shape.style.width > 0) {
    applyStroke(ctx, shape.style, env, 1);
    ctx.beginPath();
    ctx.moveTo(quad.p1.x, quad.p1.y);
    ctx.lineTo(quad.p2.x, quad.p2.y);
    ctx.stroke();
    if (wide) {
      ctx.beginPath();
      ctx.moveTo(quad.q1.x, quad.q1.y);
      ctx.lineTo(quad.q2.x, quad.q2.y);
      ctx.stroke();
    }
  }

  if (shape.label) {
    const n = channelNormal(shape);
    const mid = midpoint(quad.p1, quad.p2);
    const center = add(mid, mul(n, shape.width / 2));
    drawChip(
      ctx,
      shape.label,
      center.x,
      center.y,
      'left',
      shape.style.color,
      shape.style.fontSize * env.unit,
      env.unit,
    );
  }
}

export function hitChannel(shape: ChannelShape, p: Point, _env: ShapeEnv, tol: number): boolean {
  const ab = sub(shape.b, shape.a);
  const len = length(ab);
  if (len < 1e-6) return distance(shape.a, p) <= tol;
  const u = mul(ab, 1 / len);
  const n = perp(u);
  const t = dot(sub(p, shape.a), u);
  if (t < -tol || t > len + tol) return false;
  const perpDist = dot(sub(p, shape.a), n);
  if (Math.abs(shape.width) < 1) return Math.abs(perpDist) <= tol;
  const lo = Math.min(0, shape.width) - tol;
  const hi = Math.max(0, shape.width) + tol;
  return perpDist >= lo && perpDist <= hi;
}

export function channelHandles(shape: ChannelShape): Handle[] {
  const n = channelNormal(shape);
  const mid = add(midpoint(shape.a, shape.b), mul(n, shape.width));
  return [
    { id: 'a', point: shape.a, cursor: 'crosshair' },
    { id: 'b', point: shape.b, cursor: 'crosshair' },
    { id: 'w', point: mid, cursor: 'ns-resize' },
  ];
}

export function channelBounds(shape: ChannelShape): Rect {
  const quad = channelQuad(shape);
  if (!quad) return { x: shape.a.x, y: shape.a.y, w: 0, h: 0 };
  const xs = [quad.p1.x, quad.p2.x, quad.q1.x, quad.q2.x];
  const ys = [quad.p1.y, quad.p2.y, quad.q1.y, quad.q2.y];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function translateChannel(shape: ChannelShape, dx: number, dy: number): ChannelShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveChannelHandle(shape: ChannelShape, handleId: string, p: Point): ChannelShape {
  if (handleId === 'a') return { ...shape, a: p };
  if (handleId === 'b') return { ...shape, b: p };
  if (handleId === 'w') {
    const n = channelNormal(shape);
    return { ...shape, width: dot(sub(p, shape.a), n) };
  }
  return shape;
}
