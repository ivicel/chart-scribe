import { describe, expect, it } from 'vitest';
import { bytesFromDataUrl, MAX_EXPORT_DIMENSION } from '../core/export';
import { drawChip } from '../core/shapes/common';

describe('PNG fallback encoder', () => {
  it('turns a base64 PNG data URL into the exact bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const base64 = btoa(String.fromCharCode(...png));
    const decoded = bytesFromDataUrl(`data:image/png;base64,${base64}`);
    expect(Array.from(decoded)).toEqual(Array.from(png));
  });

  it('rejects empty or non-base64 data URLs', () => {
    expect(() => bytesFromDataUrl('data:,')).toThrow();
    expect(() => bytesFromDataUrl('data:image/png;base64,')).toThrow();
    expect(() => bytesFromDataUrl('not-a-data-url')).toThrow();
  });

  it('keeps the documented 16384px export ceiling', () => {
    expect(MAX_EXPORT_DIMENSION).toBe(16384);
  });
});

describe('chip rendering on older WebKit', () => {
  it('does not rely on ctx.roundRect (missing before Safari 16)', () => {
    const calls: string[] = [];
    const ctx = {
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      beginPath: () => calls.push('beginPath'),
      moveTo: () => calls.push('moveTo'),
      lineTo: () => calls.push('lineTo'),
      quadraticCurveTo: () => calls.push('quad'),
      closePath: () => calls.push('closePath'),
      fill: () => calls.push('fill'),
      fillText: () => calls.push('fillText'),
      measureText: () => ({ width: 20 }),
      font: '',
      textAlign: '',
      textBaseline: '',
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;

    expect(() => drawChip(ctx, 'H2', 10, 20, 'left', '#ffffff', 13, 1)).not.toThrow();
    expect(calls).toContain('fillText');
    expect(calls).toContain('quad');
    expect(calls).not.toContain('roundRect');
  });
});
