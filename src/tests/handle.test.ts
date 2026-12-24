import { describe, expect, it } from 'vitest';
import { makeChannel, makeFib, makeLine, makeSmudge, makeZone } from '../core/factories';
import { moveShapeHandle, shapeHandles } from '../core/shapes';
import { smudgeRect } from '../core/shapes/smudge';
import { zoneRect } from '../core/shapes/zone';
import { DEFAULT_STYLE } from '../editor/defaults';

const style = DEFAULT_STYLE;

function angleOf(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

function expectAngle(a: { x: number; y: number }, b: { x: number; y: number }, degrees: number): void {
  let diff = angleOf(a, b) - degrees;
  while (diff > 180) diff -= 360;
  while (diff <= -180) diff += 360;
  expect(Math.abs(diff)).toBeLessThan(1e-6);
}

describe('shift-constrained handle dragging', () => {
  it('snaps a line endpoint to horizontal around the fixed endpoint', () => {
    const line = makeLine({ x: 100, y: 100 }, { x: 200, y: 100 }, style);
    const next = moveShapeHandle(line, 'b', { x: 320, y: 118 }, true);
    expect(next.type).toBe('line');
    if (next.type !== 'line') return;
    expect(next.a).toEqual({ x: 100, y: 100 });
    expect(next.b.y).toBeCloseTo(100);
    expect(next.b.x).toBeCloseTo(100 + Math.hypot(220, 18));
  });

  it('snaps a line endpoint to 45 and 90 degrees', () => {
    const line = makeLine({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const diag = moveShapeHandle(line, 'b', { x: 100, y: 90 }, true);
    if (diag.type !== 'line') throw new Error('expected line');
    expectAngle(diag.a, diag.b, 45);

    const vertical = moveShapeHandle(line, 'b', { x: 8, y: 150 }, true);
    if (vertical.type !== 'line') throw new Error('expected line');
    expectAngle(vertical.a, vertical.b, 90);
  });

  it('snaps the start point around the end point when dragging a', () => {
    const line = makeLine({ x: 0, y: 0 }, { x: 200, y: 200 }, style);
    const next = moveShapeHandle(line, 'a', { x: 50, y: 10 }, true);
    if (next.type !== 'line') throw new Error('expected line');
    expect(next.b).toEqual({ x: 200, y: 200 });
    expectAngle(next.b, next.a, -135);
  });

  it('leaves endpoints unchanged without the snap flag', () => {
    const line = makeLine({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const next = moveShapeHandle(line, 'b', { x: 120, y: 30 }, false);
    if (next.type !== 'line') throw new Error('expected line');
    expect(next.b).toEqual({ x: 120, y: 30 });
  });

  it('does not constrain horizontal-line handles', () => {
    const line = makeLine({ x: 0, y: 50 }, { x: 10, y: 50 }, style, { horizontal: true });
    const next = moveShapeHandle(line, 'a', { x: 300, y: 80 }, true);
    if (next.type !== 'line') throw new Error('expected line');
    expect(next.a.y).toBe(80);
    expect(next.b.y).toBe(80);
  });

  it('snaps a channel baseline endpoint and keeps the width', () => {
    const channel = makeChannel({ x: 0, y: 0 }, { x: 100, y: 0 }, 30, style);
    const next = moveShapeHandle(channel, 'b', { x: 120, y: 28 }, true);
    if (next.type !== 'channel') throw new Error('expected channel');
    expect(next.a).toEqual({ x: 0, y: 0 });
    expect(next.width).toBe(30);
    expectAngle(next.a, next.b, 0);
  });

  it('snaps a fib endpoint around the other endpoint', () => {
    const fib = makeFib({ x: 0, y: 0 }, { x: 100, y: 100 }, [0, 0.5, 1], style);
    const next = moveShapeHandle(fib, 'b', { x: 100, y: 60 }, true);
    if (next.type !== 'fib') throw new Error('expected fib');
    expectAngle(next.a, next.b, 45);
  });

  it('keeps zone corner drags square around the opposite corner', () => {
    const zone = makeZone({ x: 50, y: 50 }, { x: 150, y: 100 }, style);
    const next = moveShapeHandle(zone, 'nw', { x: 20, y: 10 }, true);
    if (next.type !== 'zone') throw new Error('expected zone');
    const rect = zoneRect(next);
    expect(rect.w).toBeCloseTo(rect.h);
    expect(rect.x + rect.w).toBeCloseTo(150);
    expect(rect.y + rect.h).toBeCloseTo(100);
  });

  it('does not square zone edge handles or other handles', () => {
    const zone = makeZone({ x: 50, y: 50 }, { x: 150, y: 100 }, style);
    const next = moveShapeHandle(zone, 'n', { x: 0, y: 10 }, true);
    if (next.type !== 'zone') throw new Error('expected zone');
    expect(zoneRect(next)).toEqual({ x: 50, y: 10, w: 100, h: 90 });
  });

  it('keeps smudge mask corner drags square with Shift', () => {
    const smudge = makeSmudge({ x: 50, y: 50 }, { x: 150, y: 100 }, style);
    const next = moveShapeHandle(smudge, 'se', { x: 190, y: 130 }, true);
    if (next.type !== 'smudge') throw new Error('expected smudge');
    const rect = smudgeRect(next);
    expect(rect.w).toBeCloseTo(rect.h);
    expect(rect.x).toBeCloseTo(50);
    expect(rect.y).toBeCloseTo(50);
  });

  it('resizes smudge masks through their rect handles', () => {
    const smudge = makeSmudge({ x: 50, y: 50 }, { x: 150, y: 100 }, style);
    const next = moveShapeHandle(smudge, 'e', { x: 200, y: 0 }, false);
    if (next.type !== 'smudge') throw new Error('expected smudge');
    expect(smudgeRect(next)).toEqual({ x: 50, y: 50, w: 150, h: 50 });
  });

  it('uses a non-crosshair cursor for endpoint handles', () => {
    const env = { unit: 1, scale: 1, width: 1000, height: 600 };
    const shapes = [
      makeLine({ x: 0, y: 0 }, { x: 100, y: 100 }, style),
      makeLine({ x: 0, y: 50 }, { x: 10, y: 50 }, style, { horizontal: true }),
      makeChannel({ x: 0, y: 0 }, { x: 100, y: 0 }, 30, style),
      makeFib({ x: 0, y: 0 }, { x: 100, y: 100 }, [0, 0.5, 1], style),
      makeZone({ x: 0, y: 0 }, { x: 100, y: 100 }, style),
      makeSmudge({ x: 0, y: 0 }, { x: 100, y: 100 }, style),
    ];
    for (const shape of shapes) {
      for (const handle of shapeHandles(shape, env)) {
        // Every resize anchor reads as a finger/hand, not crosshair or resize arrows.
        expect(handle.cursor).toBe('pointer');
      }
    }
  });
});
