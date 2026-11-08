import { describe, expect, it } from 'vitest';
import { draftToShape, finalizeDraft } from '../core/draft';
import { makeSmudge } from '../core/factories';
import { hitSmudge, smudgeBounds, translateSmudge } from '../core/shapes/smudge';
import type { ShapeEnv, SmudgeShape } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';

const env: ShapeEnv = { unit: 1, scale: 1, width: 1000, height: 600 };
const style = { ...DEFAULT_STYLE, width: 20 };

describe('smudge brush', () => {
  it('hits along the stroke and misses outside it', () => {
    const shape = makeSmudge(
      [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
      ],
      style,
    );
    expect(hitSmudge(shape, { x: 200, y: 105 }, env, 2)).toBe(true);
    expect(hitSmudge(shape, { x: 200, y: 160 }, env, 2)).toBe(false);
  });

  it('includes the brush radius in its bounds', () => {
    const shape = makeSmudge([{ x: 100, y: 100 }], style);
    expect(smudgeBounds(shape, env)).toEqual({ x: 90, y: 90, w: 20, h: 20 });
  });

  it('translates every point of the stroke', () => {
    const shape = makeSmudge(
      [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
      ],
      style,
    );
    expect(translateSmudge(shape, 5, -3).points).toEqual([
      { x: 15, y: 17 },
      { x: 35, y: 37 },
    ]);
  });

  it('builds a preview and a final shape with the default brush width', () => {
    const draft = { tool: 'smudge' as const, points: [{ x: 10, y: 10 }] };
    const preview = draftToShape(draft, DEFAULT_STYLE, env) as SmudgeShape;
    expect(preview.type).toBe('smudge');
    expect(preview.style.width).toBe(DEFAULT_STYLE.brushWidth);
    const final = finalizeDraft(draft, DEFAULT_STYLE, env, 2) as SmudgeShape;
    expect(final.type).toBe('smudge');
    expect(final.points).toEqual([{ x: 10, y: 10 }]);
  });

  it('accepts a single click as a brush dab', () => {
    const shape = makeSmudge([{ x: 40, y: 40 }], style);
    expect(hitSmudge(shape, { x: 45, y: 45 }, env, 0)).toBe(true);
  });
});
