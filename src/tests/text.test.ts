import { describe, expect, it } from 'vitest';
import { makeText } from '../core/factories';
import {
  drawTextNote,
  hitTextNote,
  textBounds,
  textLayout,
  translateTextNote,
} from '../core/shapes/text';
import type { ShapeEnv } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const plain = { ...DEFAULT_STYLE, fillOpacity: 0 };

function recordingCtx(): { ctx: CanvasRenderingContext2D; calls: string[] } {
  const calls: string[] = [];
  const ctx = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    fillText: (text: string) => calls.push(`fill:${text}`),
    fillRect: (_x: number, _y: number, w: number, h: number) =>
      calls.push(`rect:${Math.round(w)}x${Math.round(h)}`),
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('text note shape', () => {
  it('lays out every line with the style fontSize', () => {
    const note = makeText({ x: 100, y: 100 }, 'first line\nsecond', plain);
    const layout = textLayout(note, env);
    expect(layout.lines).toEqual(['first line', 'second']);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.fontPx).toBe(13);
    expect(layout.height).toBeCloseTo(2 * 13 * 1.35);
    expect(layout.pad).toBe(0);
  });

  it('scales with the document unit and fontSize', () => {
    const note = makeText({ x: 0, y: 0 }, 'note', { ...plain, fontSize: 20 });
    const layout = textLayout(note, { ...env, unit: 2 });
    expect(layout.fontPx).toBe(40);
  });

  it('hit-tests its text box with tolerance', () => {
    const note = makeText({ x: 100, y: 100 }, 'just a note', plain);
    const bounds = textBounds(note, env);
    expect(hitTextNote(note, { x: 104, y: 110 }, env, 2)).toBe(true);
    expect(hitTextNote(note, { x: bounds.x + bounds.w - 1, y: bounds.y + 1 }, env, 2)).toBe(true);
    expect(hitTextNote(note, { x: 600, y: 500 }, env, 2)).toBe(false);
  });

  it('moves by translating its anchor', () => {
    const note = makeText({ x: 100, y: 100 }, 'note', plain);
    const moved = translateTextNote(note, 12, -8);
    expect(moved.at).toEqual({ x: 112, y: 92 });
    expect(moved.text).toBe(note.text);
    expect(moved.id).toBe(note.id);
  });

  it('draws each line as plain filled text when there is no background', () => {
    const note = makeText({ x: 10, y: 20 }, 'hello\n世界', plain);
    const { ctx, calls } = recordingCtx();
    drawTextNote(ctx, note, env);
    expect(calls).toEqual(['save', 'fill:hello', 'fill:世界', 'restore']);
    // Lighter regular weight instead of semibold.
    expect(ctx.font.startsWith('400 ')).toBe(true);
  });

  it('paints a translucent background plate when fillOpacity is set', () => {
    const note = makeText({ x: 10, y: 20 }, 'hello', { ...DEFAULT_STYLE, fillOpacity: 0.2 });
    const { ctx, calls } = recordingCtx();
    drawTextNote(ctx, note, env);
    expect(calls.some((call) => call.startsWith('rect:'))).toBe(true);
    expect(textBounds(note, env).x).toBeLessThan(10);
  });

  it('draws nothing for an empty note', () => {
    const note = makeText({ x: 0, y: 0 }, '', plain);
    const { ctx, calls } = recordingCtx();
    drawTextNote(ctx, note, env);
    expect(calls).toEqual([]);
  });
});
