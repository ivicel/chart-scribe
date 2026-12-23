import { describe, expect, it } from 'vitest';
import { makeMarker } from '../core/factories';
import { drawMarker } from '../core/shapes/marker';
import type { ShapeEnv } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';

function recordingCtx(): { ctx: CanvasRenderingContext2D; calls: string[] } {
  const calls: string[] = [];
  const ctx = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    fillText: (text: string) => calls.push(`fill:${text}`),
    strokeText: (text: string) => calls.push(`stroke:${text}`),
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    lineJoin: '',
    lineWidth: 0,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };

describe('marker text', () => {
  it('draws the number and note as plain filled text without an outline', () => {
    const marker = { ...makeMarker({ x: 10, y: 20 }, 3, DEFAULT_STYLE), note: 'H2' };
    const { ctx, calls } = recordingCtx();
    drawMarker(ctx, marker, env);
    expect(calls.filter((c) => c.startsWith('fill:'))).toEqual(['fill:3', 'fill:H2']);
    expect(calls.some((c) => c.startsWith('stroke:'))).toBe(false);
  });
});
