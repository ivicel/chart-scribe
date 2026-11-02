import { distance, rectsIntersect } from './math';
import { shapeBounds, shapeHandles, hitShape } from './shapes';
import type { Handle, Point, Rect, Shape, ShapeEnv, Viewport } from './types';
import { docToScreen } from './viewport';

export function hitTest(
  shapes: Shape[],
  p: Point,
  env: ShapeEnv,
  tol: number,
): Shape | null {
  for (let i = shapes.length - 1; i >= 0; i -= 1) {
    const shape = shapes[i];
    if (shape && hitShape(shape, p, env, tol)) return shape;
  }
  return null;
}

export function hitHandle(shape: Shape, p: Point, env: ShapeEnv, radiusDoc: number): Handle | null {
  let best: Handle | null = null;
  let bestDist = radiusDoc;
  for (const handle of shapeHandles(shape, env)) {
    const d = distance(handle.point, p);
    if (d <= bestDist) {
      best = handle;
      bestDist = d;
    }
  }
  return best;
}

export function findShape(shapes: Shape[], id: string): Shape | undefined {
  return shapes.find((s) => s.id === id);
}

export function shapesInRect(shapes: Shape[], rect: Rect, env: ShapeEnv): string[] {
  return shapes.filter((s) => rectsIntersect(shapeBounds(s, env), rect)).map((s) => s.id);
}

export function docRectToScreen(rect: Rect, vp: Viewport): { x: number; y: number; w: number; h: number } {
  const a = docToScreen(vp, { x: rect.x, y: rect.y });
  return { x: a.x, y: a.y, w: rect.w * vp.scale, h: rect.h * vp.scale };
}
