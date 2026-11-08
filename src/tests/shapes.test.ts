import { describe, expect, it } from 'vitest';
import { makeChannel, makeLine, makeMarker, makeZone } from '../core/factories';
import { hitTest, hitHandle, shapesInRect } from '../core/hit';
import { channelBounds, channelQuad, hitChannel } from '../core/shapes/channel';
import { hitLine, lineHandles } from '../core/shapes/line';
import { markerHandles } from '../core/shapes/marker';
import { moveZoneHandle, zoneHandles } from '../core/shapes/zone';
import { DEFAULT_STYLE } from '../editor/defaults';
import type { ShapeEnv } from '../core/types';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const style = DEFAULT_STYLE;

describe('line', () => {
  it('hits a horizontal line anywhere across the image', () => {
    const line = makeLine({ x: 10, y: 50 }, { x: 20, y: 50 }, style, { horizontal: true });
    expect(hitLine(line, { x: 999, y: 52 }, env, 3)).toBe(true);
    expect(hitLine(line, { x: 999, y: 60 }, env, 3)).toBe(false);
    expect(lineHandles(line, env)).toHaveLength(1);
  });

  it('hits a diagonal segment', () => {
    const line = makeLine({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    expect(hitLine(line, { x: 50, y: 52 }, env, 3)).toBe(true);
    expect(hitLine(line, { x: 50, y: 60 }, env, 3)).toBe(false);
  });
});

describe('channel', () => {
  it('computes a perpendicular offset band', () => {
    const channel = makeChannel({ x: 0, y: 0 }, { x: 100, y: 0 }, 30, style);
    const quad = channelQuad(channel);
    expect(quad?.q1).toEqual({ x: 0, y: 30 });
    expect(quad?.q2).toEqual({ x: 100, y: 30 });
    expect(channelBounds(channel)).toEqual({ x: 0, y: 0, w: 100, h: 30 });
  });

  it('is hittable inside the band and not outside it', () => {
    const channel = makeChannel({ x: 0, y: 0 }, { x: 100, y: 0 }, 30, style);
    expect(hitChannel(channel, { x: 50, y: 15 }, env, 3)).toBe(true);
    expect(hitChannel(channel, { x: 50, y: 45 }, env, 3)).toBe(false);
    expect(hitChannel(channel, { x: 150, y: 15 }, env, 3)).toBe(false);
  });
});

describe('hit testing', () => {
  it('returns the topmost shape', () => {
    const bottom = makeZone({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const top = makeZone({ x: 20, y: 20 }, { x: 80, y: 80 }, style);
    expect(hitTest([bottom, top], { x: 50, y: 50 }, env, 4)?.id).toBe(top.id);
  });

  it('honours the document-space tolerance', () => {
    const line = makeLine({ x: 0, y: 0 }, { x: 100, y: 0 }, style);
    expect(hitTest([line], { x: 50, y: 5 }, env, 6)).not.toBeNull();
    expect(hitTest([line], { x: 50, y: 5 }, env, 2)).toBeNull();
  });

  it('finds handles near a point', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const handle = hitHandle(zone, { x: 101, y: 99 }, env, 5);
    expect(handle?.id).toBe('se');
    expect(zoneHandles(zone)).toHaveLength(8);
  });

  it('selects shapes intersecting a marquee', () => {
    const a = makeZone({ x: 0, y: 0 }, { x: 50, y: 50 }, style);
    const b = makeZone({ x: 200, y: 200 }, { x: 300, y: 300 }, style);
    const marker = makeMarker({ x: 60, y: 60 }, 1, style);
    const ids = shapesInRect([a, b, marker], { x: 40, y: 40, w: 40, h: 40 }, env);
    expect(ids).toContain(a.id);
    expect(ids).toContain(marker.id);
    expect(ids).not.toContain(b.id);
  });
});

describe('marker', () => {
  it('has no center handle covering the number', () => {
    const marker = makeMarker({ x: 10, y: 10 }, 1, style);
    expect(markerHandles(marker)).toEqual([]);
  });
});

describe('zone handles', () => {
  it('moves a single edge', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const stretched = moveZoneHandle(zone, 'n', { x: 0, y: -20 });
    expect(stretched.a).toEqual({ x: 0, y: -20 });
    expect(stretched.b).toEqual({ x: 100, y: 100 });
  });

  it('moves a corner on both axes', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 100, y: 100 }, style);
    const stretched = moveZoneHandle(zone, 'se', { x: 150, y: 160 });
    expect(stretched.b).toEqual({ x: 150, y: 160 });
  });
});
