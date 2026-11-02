import { distance, dot, normalize, perp, rectFromPoints, sub } from './math';
import { makeChannel, makeFib, makeLine, makeZone } from './factories';
import type { ChannelShape, Draft, FibShape, Shape, ShapeEnv, StyleDefaults } from './types';

function channelNormalBetween(a: { x: number; y: number }, b: { x: number; y: number }) {
  return normalize(perp(sub(b, a)));
}

/** Build a temporary shape used for the live preview. */
export function draftToShape(draft: Draft, defaults: StyleDefaults, env: ShapeEnv): Shape | null {
  switch (draft.tool) {
    case 'line':
      return makeLine(draft.start, draft.current, defaults, { arrow: defaults.arrow });
    case 'hline':
      return makeLine({ x: 0, y: draft.y }, { x: env.width, y: draft.y }, defaults, {
        horizontal: true,
        arrow: defaults.arrow,
      });
    case 'zone':
      return makeZone(draft.start, draft.current, defaults);
    case 'channel': {
      const [p0, p1] = draft.points;
      if (!p0) return null;
      if (!p1) return makeLine(p0, draft.current, defaults, {});
      const width = dot(sub(draft.current, p0), channelNormalBetween(p0, p1));
      return makeChannel(p0, p1, width, defaults);
    }
    case 'fib': {
      const [p0, p1] = draft.points;
      if (!p0) return null;
      if (!p1) return makeLine(p0, draft.current, defaults, {});
      return makeFib(p0, p1, 'custom', draft.current, defaults.ratios, defaults);
    }
  }
}

export function finalizeDraft(
  draft: Draft,
  defaults: StyleDefaults,
  env: ShapeEnv,
  minSize: number,
): Shape | null {
  switch (draft.tool) {
    case 'line': {
      if (distance(draft.start, draft.current) < minSize) return null;
      return makeLine(draft.start, draft.current, defaults, { arrow: defaults.arrow });
    }
    case 'hline':
      return makeLine({ x: 0, y: draft.y }, { x: env.width, y: draft.y }, defaults, {
        horizontal: true,
        arrow: defaults.arrow,
      });
    case 'zone': {
      const r = rectFromPoints(draft.start, draft.current);
      if (Math.max(r.w, r.h) < minSize) return null;
      return makeZone(draft.start, draft.current, defaults);
    }
    case 'channel': {
      const [p0, p1, p2] = draft.points;
      if (!p0 || !p1) return null;
      const n = channelNormalBetween(p0, p1);
      const width = p2 ? dot(sub(p2, p0), n) : 60 * env.unit;
      if (Math.abs(width) < 0.5) return null;
      const shape: ChannelShape = makeChannel(p0, p1, width, defaults);
      return shape;
    }
    case 'fib': {
      const [p0, p1, p2] = draft.points;
      if (!p0 || !p1) return null;
      const shape: FibShape = p2
        ? makeFib(p0, p1, 'custom', p2, defaults.ratios, defaults)
        : makeFib(p0, p1, 'end', undefined, defaults.ratios, defaults);
      return shape;
    }
  }
}
