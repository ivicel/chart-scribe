import { describe, expect, it } from 'vitest';
import { draftToShape, finalizeDraft } from '../core/draft';
import { makeSmudge } from '../core/factories';
import { hitSmudge, smudgeBounds, smudgeHandles, smudgeRect, translateSmudge } from '../core/shapes/smudge';
import type { ShapeEnv, SmudgeShape } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };

describe('smudge mask', () => {
  it('hits inside the rectangle and misses outside it', () => {
    const shape = makeSmudge({ x: 100, y: 100 }, { x: 300, y: 200 }, DEFAULT_STYLE);
    expect(hitSmudge(shape, { x: 200, y: 150 }, env, 0)).toBe(true);
    expect(hitSmudge(shape, { x: 200, y: 210 }, env, 0)).toBe(false);
    expect(hitSmudge(shape, { x: 90, y: 150 }, env, 0)).toBe(false);
    expect(hitSmudge(shape, { x: 95, y: 150 }, env, 6)).toBe(true);
  });

  it('covers the whole rectangle regardless of corner order', () => {
    const shape = makeSmudge({ x: 300, y: 200 }, { x: 100, y: 100 }, DEFAULT_STYLE);
    expect(smudgeRect(shape)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
    expect(smudgeBounds(shape, env)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
    expect(hitSmudge(shape, { x: 200, y: 150 }, env, 0)).toBe(true);
  });

  it('translates both corners', () => {
    const shape = makeSmudge({ x: 10, y: 20 }, { x: 30, y: 40 }, DEFAULT_STYLE);
    const moved = translateSmudge(shape, 5, -3);
    expect(moved.a).toEqual({ x: 15, y: 17 });
    expect(moved.b).toEqual({ x: 35, y: 37 });
  });

  it('exposes eight resize handles', () => {
    const shape = makeSmudge({ x: 10, y: 20 }, { x: 30, y: 40 }, DEFAULT_STYLE);
    expect(smudgeHandles(shape).map((h) => h.id)).toEqual(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']);
  });

  it('builds a preview and a final rectangle from the draft corners', () => {
    const draft = { tool: 'smudge' as const, start: { x: 10, y: 10 }, current: { x: 80, y: 40 } };
    const preview = draftToShape(draft, DEFAULT_STYLE, env) as SmudgeShape;
    expect(preview.type).toBe('smudge');
    expect(smudgeRect(preview)).toEqual({ x: 10, y: 10, w: 70, h: 30 });
    const final = finalizeDraft(draft, DEFAULT_STYLE, env, 2) as SmudgeShape;
    expect(final.type).toBe('smudge');
    expect(smudgeRect(final)).toEqual({ x: 10, y: 10, w: 70, h: 30 });
  });

  it('discards a click without a dragged rectangle', () => {
    const draft = { tool: 'smudge' as const, start: { x: 10, y: 10 }, current: { x: 10, y: 10 } };
    expect(finalizeDraft(draft, DEFAULT_STYLE, env, 2)).toBeNull();
  });
});
