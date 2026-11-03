import type { Handle, Point, Rect, Shape, ShapeEnv } from '../types';
import * as channel from './channel';
import * as fib from './fib';
import * as line from './line';
import * as marker from './marker';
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
  }
}

export function moveShapeHandle(shape: Shape, handleId: string, p: Point): Shape {
  switch (shape.type) {
    case 'line':
      return line.moveLineHandle(shape, handleId, p);
    case 'zone':
      return zone.moveZoneHandle(shape, handleId, p);
    case 'channel':
      return channel.moveChannelHandle(shape, handleId, p);
    case 'marker':
      return marker.moveMarkerHandle(shape, handleId, p);
    case 'fib':
      return fib.moveFibHandle(shape, handleId, p);
  }
}
