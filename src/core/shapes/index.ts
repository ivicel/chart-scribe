import { angleSnap, squareCorner } from '../math';
import type { Handle, Point, Rect, Shape, ShapeEnv } from '../types';
import * as channel from './channel';
import * as fib from './fib';
import * as line from './line';
import * as marker from './marker';
import * as smudge from './smudge';
import * as text from './text';
import * as zone from './zone';

export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape, env: ShapeEnv): void {
  ctx.save();
  ctx.globalAlpha *= shape.style.alpha;
  switch (shape.type) {
    case 'line':
      line.drawLine(ctx, shape, env);
      break;
    case 'zone':
      zone.drawZone(ctx, shape, env);
      break;
    case 'channel':
      channel.drawChannel(ctx, shape, env);
      break;
    case 'marker':
      marker.drawMarker(ctx, shape, env);
      break;
    case 'fib':
      fib.drawFib(ctx, shape, env);
      break;
    case 'smudge':
      smudge.drawSmudge(ctx, shape, env);
      break;
    case 'text':
      text.drawTextNote(ctx, shape, env);
      break;
  }
  ctx.restore();
}

export function hitShape(shape: Shape, p: Point, env: ShapeEnv, tol: number): boolean {
  switch (shape.type) {
    case 'line':
      return line.hitLine(shape, p, env, tol);
    case 'zone':
      return zone.hitZone(shape, p, env, tol);
    case 'channel':
      return channel.hitChannel(shape, p, env, tol);
    case 'marker':
      return marker.hitMarker(shape, p, env, tol);
    case 'fib':
      return fib.hitFib(shape, p, env, tol);
    case 'smudge':
      return smudge.hitSmudge(shape, p, env, tol);
    case 'text':
      return text.hitTextNote(shape, p, env, tol);
  }
}

export function shapeHandles(shape: Shape, env: ShapeEnv): Handle[] {
  switch (shape.type) {
    case 'line':
      return line.lineHandles(shape, env);
    case 'zone':
      return zone.zoneHandles(shape);
    case 'channel':
      return channel.channelHandles(shape);
    case 'marker':
      return marker.markerHandles(shape);
    case 'fib':
      return fib.fibHandles(shape);
    case 'smudge':
      return smudge.smudgeHandles(shape);
    case 'text':
      return text.textHandles(shape);
  }
}

export function shapeBounds(shape: Shape, env: ShapeEnv): Rect {
  switch (shape.type) {
    case 'line':
      return line.lineBounds(shape, env);
    case 'zone':
      return zone.zoneBounds(shape);
    case 'channel':
      return channel.channelBounds(shape);
    case 'marker':
      return marker.markerBounds(shape, env);
    case 'fib':
      return fib.fibBounds(shape, env);
    case 'smudge':
      return smudge.smudgeBounds(shape, env);
    case 'text':
      return text.textBounds(shape, env);
  }
}

export function translateShape(shape: Shape, dx: number, dy: number): Shape {
  switch (shape.type) {
    case 'line':
      return line.translateLine(shape, dx, dy);
    case 'zone':
      return zone.translateZone(shape, dx, dy);
    case 'channel':
      return channel.translateChannel(shape, dx, dy);
    case 'marker':
      return marker.translateMarker(shape, dx, dy);
    case 'fib':
      return fib.translateFib(shape, dx, dy);
    case 'smudge':
      return smudge.translateSmudge(shape, dx, dy);
    case 'text':
      return text.translateTextNote(shape, dx, dy);
  }
}

/**
 * Shift-constrained handle position, mirroring the creation constraints:
 * two-point endpoints (line, channel baseline, fib) snap to 0°/45°/90° around
 * the fixed endpoint; zone/smudge corners keep the box square around the
 * opposite corner. Handle ids that carry no constraint return the raw point.
 */
function constrainedHandlePoint(shape: Shape, handleId: string, p: Point): Point {
  switch (shape.type) {
    case 'line':
      if (shape.horizontal) return p;
      if (handleId === 'a') return angleSnap(shape.b, p);
      if (handleId === 'b') return angleSnap(shape.a, p);
      return p;
    case 'channel':
    case 'fib':
      if (handleId === 'a') return angleSnap(shape.b, p);
      if (handleId === 'b') return angleSnap(shape.a, p);
      return p;
    case 'zone':
    case 'smudge': {
      const r = shape.type === 'zone' ? zone.zoneRect(shape) : smudge.smudgeRect(shape);
      const opposite: Record<string, Point> = {
        nw: { x: r.x + r.w, y: r.y + r.h },
        ne: { x: r.x, y: r.y + r.h },
        sw: { x: r.x + r.w, y: r.y },
        se: { x: r.x, y: r.y },
      };
      const fixed = opposite[handleId];
      return fixed ? squareCorner(fixed, p) : p;
    }
    default:
      return p;
  }
}

export function moveShapeHandle(shape: Shape, handleId: string, p: Point, snap = false): Shape {
  const target = snap ? constrainedHandlePoint(shape, handleId, p) : p;
  switch (shape.type) {
    case 'line':
      return line.moveLineHandle(shape, handleId, target);
    case 'zone':
      return zone.moveZoneHandle(shape, handleId, target);
    case 'channel':
      return channel.moveChannelHandle(shape, handleId, target);
    case 'marker':
      return marker.moveMarkerHandle(shape, handleId, target);
    case 'fib':
      return fib.moveFibHandle(shape, handleId, target);
    case 'smudge':
      return smudge.moveSmudgeHandle(shape, handleId, target);
    case 'text':
      return text.moveTextHandle(shape, handleId, target);
  }
}
