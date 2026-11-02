import { describe, expect, it } from 'vitest';
import {
  angleSnap,
  clipRayToRect,
  distToSegment,
  normalizeRect,
  rectFromPoints,
  squareCorner,
} from '../core/math';

const rect = { x: 0, y: 0, w: 100, h: 100 };

describe('clipRayToRect', () => {
  it('clips a finite segment', () => {
    const clipped = clipRayToRect({ x: -10, y: 50 }, { x: 120, y: 0 }, 0, 1, rect);
    expect(clipped).not.toBeNull();
    expect(clipped?.[0]).toEqual({ x: 0, y: 50 });
    expect(clipped?.[1]?.x).toBeCloseTo(100);
  });

  it('clips an infinite line to the rect edges', () => {
    const clipped = clipRayToRect({ x: 0, y: 50 }, { x: 1, y: 0 }, -Infinity, Infinity, rect);
    expect(clipped?.[0]).toEqual({ x: 0, y: 50 });
    expect(clipped?.[1]).toEqual({ x: 100, y: 50 });
  });

  it('clips a ray', () => {
    const clipped = clipRayToRect({ x: 50, y: -20 }, { x: 0, y: 1 }, 0, Infinity, rect);
    expect(clipped?.[0]).toEqual({ x: 50, y: 0 });
    expect(clipped?.[1]).toEqual({ x: 50, y: 100 });
  });

  it('returns null when the line misses the rect', () => {
    expect(clipRayToRect({ x: 0, y: 200 }, { x: 1, y: 0 }, -Infinity, Infinity, rect)).toBeNull();
    expect(clipRayToRect({ x: 50, y: 50 }, { x: 0, y: 0 }, -Infinity, Infinity, rect)).toBeNull();
  });

  it('returns null for a ray pointing away', () => {
    expect(clipRayToRect({ x: -10, y: 50 }, { x: -1, y: 0 }, 0, Infinity, rect)).toBeNull();
  });
});

describe('geometry helpers', () => {
  it('measures distance to a segment', () => {
    expect(distToSegment({ x: 50, y: 10 }, { x: 0, y: 0 }, { x: 100, y: 0 })).toBeCloseTo(10);
    expect(distToSegment({ x: -10, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 })).toBeCloseTo(10);
    expect(distToSegment({ x: 50, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 })).toBeCloseTo(0);
  });

  it('snaps angles to 45 degree steps', () => {
    const snapped = angleSnap({ x: 0, y: 0 }, { x: 10, y: 3 });
    expect(snapped.y).toBeCloseTo(0);
    expect(snapped.x).toBeCloseTo(Math.hypot(10, 3));
  });

  it('builds a square corner', () => {
    expect(squareCorner({ x: 0, y: 0 }, { x: 30, y: 10 })).toEqual({ x: 30, y: 30 });
    expect(squareCorner({ x: 0, y: 0 }, { x: -30, y: 10 })).toEqual({ x: -30, y: 30 });
  });

  it('normalizes rects', () => {
    expect(rectFromPoints({ x: 10, y: 20 }, { x: 0, y: 0 })).toEqual({ x: 0, y: 0, w: 10, h: 20 });
    expect(normalizeRect({ x: 10, y: 20, w: -10, h: -20 })).toEqual({ x: 0, y: 0, w: 10, h: 20 });
  });
});
