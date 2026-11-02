import type { Point, Viewport } from './types';

export const MIN_SCALE = 0.02;
export const MAX_SCALE = 32;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function docToScreen(vp: Viewport, p: Point): Point {
  return { x: p.x * vp.scale + vp.x, y: p.y * vp.scale + vp.y };
}

export function screenToDoc(vp: Viewport, p: Point): Point {
  return { x: (p.x - vp.x) / vp.scale, y: (p.y - vp.y) / vp.scale };
}

export function fitViewport(
  imageW: number,
  imageH: number,
  viewW: number,
  viewH: number,
  padding = 0.96,
): Viewport {
  if (imageW <= 0 || imageH <= 0 || viewW <= 0 || viewH <= 0) {
    return { scale: 1, x: 0, y: 0 };
  }
  const scale = Math.min(clampScale(Math.min((viewW * padding) / imageW, (viewH * padding) / imageH)), 1);
  return {
    scale,
    x: (viewW - imageW * scale) / 2,
    y: (viewH - imageH * scale) / 2,
  };
}

/** zoom keeping the document point under `screenPoint` fixed */
export function zoomAt(vp: Viewport, screenPoint: Point, factor: number): Viewport {
  const scale = clampScale(vp.scale * factor);
  const doc = screenToDoc(vp, screenPoint);
  return {
    scale,
    x: screenPoint.x - doc.x * scale,
    y: screenPoint.y - doc.y * scale,
  };
}

/** absolute zoom keeping the center of the viewport fixed */
export function zoomTo(vp: Viewport, viewW: number, viewH: number, scale: number): Viewport {
  const next = clampScale(scale);
  const center = { x: viewW / 2, y: viewH / 2 };
  const doc = screenToDoc(vp, center);
  return {
    scale: next,
    x: center.x - doc.x * next,
    y: center.y - doc.y * next,
  };
}

export function panBy(vp: Viewport, dx: number, dy: number): Viewport {
  return { scale: vp.scale, x: vp.x + dx, y: vp.y + dy };
}
