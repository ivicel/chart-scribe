import { distance, dot, normalize, perp, rectFromPoints, sub } from './math';
import { makeChannel, makeFib, makeLine, makeSmudge, makeZone } from './factories';
import type { ChannelShape, Draft, Shape, ShapeEnv, StyleDefaults } from './types';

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
      return makeZone(draft.start, draft.current, { ...defaults, width: defaults.zoneBorderWidth });
    case 'channel': {
      const [p0, p1] = draft.points;
      if (!p0) return null;
      if (!p1) return makeLine(p0, draft.current, defaults, {});
      const width = dot(sub(draft.current, p0), channelNormalBetween(p0, p1));
      // After the second point there is no width yet: show a zone-like
      // background with the default width instead of collapsing to a line.
      const previewWidth = Math.abs(width) < 1 ? 60 * env.unit : width;
      return makeChannel(p0, p1, previewWidth, {
        ...defaults,
        width: defaults.channelBorderWidth,
      });
    }
    case 'fib':
      return makeFib(draft.start, draft.current, defaults.ratios, defaults);
    case 'smudge':
      return makeSmudge(draft.start, draft.current, defaults);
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
      return makeZone(draft.start, draft.current, { ...defaults, width: defaults.zoneBorderWidth });
    }
    case 'channel': {
      const [p0, p1, p2] = draft.points;
      if (!p0 || !p1) return null;
      const n = channelNormalBetween(p0, p1);
      const rawWidth = p2 ? dot(sub(p2, p0), n) : 60 * env.unit;
      // A click on the baseline accepts the same default width shown in the preview.
      const width = Math.abs(rawWidth) < 0.5 ? 60 * env.unit : rawWidth;
      const shape: ChannelShape = makeChannel(p0, p1, width, {
        ...defaults,
        width: defaults.channelBorderWidth,
      });
      return shape;
    }
    case 'fib': {
      const rect = rectFromPoints(draft.start, draft.current);
      if (rect.w < minSize || rect.h < minSize) return null;
      return makeFib(draft.start, draft.current, defaults.ratios, defaults);
    }
    case 'smudge': {
      const r = rectFromPoints(draft.start, draft.current);
      if (Math.max(r.w, r.h) < minSize) return null;
      return makeSmudge(draft.start, draft.current, defaults);
    }
  }
}
