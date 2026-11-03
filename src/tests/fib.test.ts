import { describe, expect, it } from 'vitest';
import { makeFib, makeZone } from '../core/factories';
import { fibBounds, fibLevels, fibRect, formatRatio, hitFib, translateFib } from '../core/shapes/fib';
import { DEFAULT_STYLE } from '../editor/defaults';
import type { ShapeEnv } from '../core/types';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const style = DEFAULT_STYLE;

describe('fib / measured move box', () => {
  it('projects an up leg from its end', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [0.5, 1, 2], style);
    expect(fibLevels(fib).map((l) => l.y)).toEqual([50, 0, -100]);
  });

  it('projects a down leg from its end', () => {
    const fib = makeFib({ x: 0, y: 100 }, { x: 100, y: 200 }, [1, 2], style);
    expect(fibLevels(fib).map((l) => l.y)).toEqual([300, 400]);
  });

  it('keeps the box bounds from the two corners', () => {
    const fib = makeFib({ x: 20, y: 200 }, { x: 120, y: 100 }, [0.5], style);
    expect(fibRect(fib)).toEqual({ x: 20, y: 100, w: 100, h: 100 });
    expect(fibBounds(fib, env)).toEqual({ x: 20, y: 50, w: 100, h: 150 });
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
    expect(hitFib(fib, { x: 90, y: 0 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 900, y: 0 }, env, 6)).toBe(false);
    expect(hitFib(fib, { x: 50, y: 40 }, env, 6)).toBe(false);
  });

  it('translates both corners together', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, [1], style);
    const moved = translateFib(fib, 10, -20);
    expect(moved.a).toEqual({ x: 10, y: 180 });
    expect(moved.b).toEqual({ x: 110, y: 80 });
  });
});

describe('zone factory', () => {
  it('creates independent styles', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, style);
    zone.style.color = '#fff';
    expect(style.color).not.toBe('#fff');
  });
});
