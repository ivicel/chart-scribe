import { describe, expect, it } from 'vitest';
import { makeFib, makeZone } from '../core/factories';
import { fibAnchorPoint, fibLevels, formatRatio, hitFib } from '../core/shapes/fib';
import { DEFAULT_STYLE } from '../editor/defaults';
import type { ShapeEnv } from '../core/types';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const style = DEFAULT_STYLE;

describe('fib / measured move levels', () => {
  it('projects an up leg from its end', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 0, y: 100 }, 'end', undefined, [0.5, 1, 2], style);
    const levels = fibLevels(fib);
    expect(levels.map((l) => l.y)).toEqual([50, 0, -100]);
  });

  it('projects a down leg from its end', () => {
    const fib = makeFib({ x: 0, y: 100 }, { x: 0, y: 200 }, 'end', undefined, [1, 2], style);
    expect(fibLevels(fib).map((l) => l.y)).toEqual([300, 400]);
  });

  it('supports retracement from the leg start', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 0, y: 100 }, 'start', undefined, [0.382, 0.5, 0.618], style);
    const ys = fibLevels(fib).map((l) => l.y);
    expect(ys[0]).toBeCloseTo(161.8);
    expect(ys[1]).toBeCloseTo(150);
    expect(ys[2]).toBeCloseTo(138.2);
  });

  it('uses the custom anchor when provided', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 0, y: 100 }, 'custom', { x: 0, y: 140 }, [1, 2], style);
    expect(fibAnchorPoint(fib)).toEqual({ x: 0, y: 140 });
    expect(fibLevels(fib).map((l) => l.y)).toEqual([40, -60]);
  });

  it('formats ratio labels', () => {
    expect(formatRatio(1)).toBe('1× MM');
    expect(formatRatio(2)).toBe('2× 翻倍');
    expect(formatRatio(0.3)).toBe('0.3×');
    expect(formatRatio(1.618)).toBe('1.618×');
  });

  it('is hit on the leg and on a level line', () => {
    const fib = makeFib({ x: 0, y: 200 }, { x: 100, y: 100 }, 'end', undefined, [1], style);
    expect(hitFib(fib, { x: 50, y: 150 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 900, y: 0 }, env, 6)).toBe(true);
    expect(hitFib(fib, { x: 900, y: 40 }, env, 6)).toBe(false);
  });
});

describe('zone factory', () => {
  it('creates independent styles', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, style);
    zone.style.color = '#fff';
    expect(style.color).not.toBe('#fff');
  });
});
