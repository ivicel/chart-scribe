import { describe, expect, it } from 'vitest';
import { draftToShape } from '../core/draft';
import { makeFib, makeZone } from '../core/factories';
import {
  fibBounds,
  fibDisplayLevels,
  fibLevels,
  fibRect,
  formatRatio,
  hitFib,
  translateFib,
} from '../core/shapes/fib';
import type { ChannelShape, ShapeEnv, ZoneShape } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const style = DEFAULT_STYLE;

describe('fib / measured move box', () => {
  it('maps ratios from the start (0%) to the end (100%) on an up leg', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [0.3, 0.5, 1, 2], style);
    expect(fibLevels(fib).map((l) => l.y)).toEqual([170, 150, 100, 0]);
  });

  it('maps ratios on a down leg', () => {
    const fib = makeFib({ x: 0, y: 100 }, { x: 100, y: 200 }, [0.5, 1, 2], style);
    expect(fibLevels(fib).map((l) => l.y)).toEqual([150, 200, 300]);
  });

  it('always shows 0% at the start and 100% at the end', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [0.5], style);
    expect(fibDisplayLevels(fib).map((l) => [l.r, l.y])).toEqual([
      [1, 100],
      [0.5, 150],
      [0, 200],
    ]);
  });

  it('keeps the box bounds from the two corners and the levels', () => {
    const fib = makeFib({ x: 20, y: 200 }, { x: 120, y: 100 }, [0.5], style);
    expect(fibRect(fib)).toEqual({ x: 20, y: 100, w: 100, h: 100 });
    expect(fibBounds(fib, env)).toEqual({ x: 20, y: 100, w: 100, h: 100 });
  });

  it('formats percentages, not multipliers', () => {
    expect(formatRatio(0.3)).toBe('30%');
    expect(formatRatio(0.5)).toBe('50%');
    expect(formatRatio(1)).toBe('100%');
    expect(formatRatio(2)).toBe('200%');
    expect(formatRatio(1.618)).toBe('161.8%');
  });

  it('is hit on the leg and on a level line inside the box width', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [1], style);
    expect(hitFib(fib, { x: 50, y: 150 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 90, y: 100 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 90, y: 200 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 900, y: 100 }, env, 6)).toBe(false);
    expect(hitFib(fib, { x: 50, y: 40 }, env, 6)).toBe(false);
  });

  it('translates both corners together', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [1], style);
    const moved = translateFib(fib, 10, -20);
    expect(moved.a).toEqual({ x: 10, y: 180 });
    expect(moved.b).toEqual({ x: 110, y: 80 });
  });
});

describe('zone / channel defaults', () => {
  it('uses a 1.0 default stroke and a 0 border for fill-only tools', () => {
    expect(DEFAULT_STYLE.width).toBe(1.0);
    expect(DEFAULT_STYLE.zoneBorderWidth).toBe(0);
    expect(DEFAULT_STYLE.channelBorderWidth).toBe(0);
  });

  it('creates a zone with no border by default', () => {
    const zone = draftToShape(
      { tool: 'zone', start: { x: 0, y: 0 }, current: { x: 100, y: 80 } },
      DEFAULT_STYLE,
      env,
    ) as ZoneShape;
    expect(zone.style.width).toBe(0);
  });

  it('creates a channel with no border by default', () => {
    const channel = draftToShape(
      {
        tool: 'channel',
        points: [
          { x: 0, y: 100 },
          { x: 100, y: 100 },
        ],
        current: { x: 0, y: 160 },
      },
      DEFAULT_STYLE,
      env,
    ) as ChannelShape;
    expect(channel.style.width).toBe(0);
  });

  it('keeps independent styles', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, style);
    zone.style.color = '#fff';
    expect(style.color).not.toBe('#fff');
  });
});
