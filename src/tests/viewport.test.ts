import { describe, expect, it } from 'vitest';
import { docToScreen, fitViewport, screenToDoc, zoomAt, zoomTo } from '../core/viewport';

describe('viewport', () => {
  it('maps between doc and screen', () => {
    const vp = { scale: 2, x: 30, y: 40 };
    const screen = docToScreen(vp, { x: 10, y: 20 });
    expect(screen).toEqual({ x: 50, y: 80 });
    expect(screenToDoc(vp, screen)).toEqual({ x: 10, y: 20 });
  });

  it('fits an image with padding and centers it', () => {
    const vp = fitViewport(1000, 500, 800, 600, 0.96);
    expect(vp.scale).toBeCloseTo(0.768);
    expect(vp.x).toBeCloseTo(16);
    expect(vp.y).toBeCloseTo(108);
  });

  it('does not upscale images that are smaller than the viewport', () => {
    const vp = fitViewport(200, 100, 1200, 800);
    expect(vp.scale).toBe(1);
  });

  it('keeps the document point under the cursor fixed while zooming', () => {
    const vp = { scale: 1, x: 10, y: 20 };
    const cursor = { x: 110, y: 220 };
    const before = screenToDoc(vp, cursor);
    const zoomed = zoomAt(vp, cursor, 2);
    expect(zoomed.scale).toBe(2);
    expect(screenToDoc(zoomed, cursor)).toEqual(before);
  });

  it('zooms to an absolute scale around the center', () => {
    const vp = { scale: 0.5, x: 0, y: 0 };
    const next = zoomTo(vp, 800, 600, 1);
    const center = { x: 400, y: 300 };
    expect(next.scale).toBe(1);
    expect(screenToDoc(next, center)).toEqual(screenToDoc(vp, center));
  });
});
