import { drawShape, shapeBounds, shapeHandles } from './shapes';
import type { ImageDoc, Point, Rect, Shape, ShapeEnv, Viewport } from './types';
import { docToScreen } from './viewport';

export const ACCENT = '#4f9cf9';

export function drawImage(ctx: CanvasRenderingContext2D, image: ImageDoc, env: ShapeEnv, vp: Viewport): void {
  ctx.save();
  ctx.translate(vp.x, vp.y);
  ctx.scale(vp.scale, vp.scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image.bitmap, 0, 0, env.width, env.height);
  ctx.restore();
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  shapes: Shape[],
  env: ShapeEnv,
  options: { clip?: boolean } = {},
): void {
  const clip = options.clip ?? true;
  ctx.save();
  if (clip) {
    ctx.beginPath();
    ctx.rect(0, 0, env.width, env.height);
    ctx.clip();
  }
  for (const shape of shapes) {
    ctx.save();
    drawShape(ctx, shape, env);
    ctx.restore();
  }
  ctx.restore();
}

export function drawSelection(
  ctx: CanvasRenderingContext2D,
  shapes: Shape[],
  selection: string[],
  env: ShapeEnv,
  vp: Viewport,
): void {
  if (selection.length === 0) return;
  const selected = shapes.filter((s) => selection.includes(s.id));

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = ACCENT;
  ctx.fillStyle = 'rgba(79, 156, 249, 0.06)';
  for (const shape of selected) {
    // A single selected line keeps only its endpoint handles; the dashed box is noise.
    if (selected.length === 1 && shape.type === 'line') continue;
    const r = shapeBounds(shape, env);
    const sr = {
      x: r.x * vp.scale + vp.x,
      y: r.y * vp.scale + vp.y,
      w: r.w * vp.scale,
      h: r.h * vp.scale,
    };
    ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
    ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
  }
  ctx.restore();

  if (selected.length === 1) {
    const shape = selected[0];
    if (!shape) return;
    ctx.save();
    for (const handle of shapeHandles(shape, env)) {
      const p = docToScreen(vp, handle.point);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ACCENT;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  vp: Viewport,
): void {
  const x = Math.min(a.x, b.x) * vp.scale + vp.x;
  const y = Math.min(a.y, b.y) * vp.scale + vp.y;
  const w = Math.abs(b.x - a.x) * vp.scale;
  const h = Math.abs(b.y - a.y) * vp.scale;
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = ACCENT;
  ctx.fillStyle = 'rgba(79, 156, 249, 0.10)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function drawPreviewShape(
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  env: ShapeEnv,
): void {
  ctx.save();
  ctx.globalAlpha = 0.9;
  drawShape(ctx, shape, env);
  ctx.restore();
}

export function drawImageBorder(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  vp: Viewport,
): void {
  const x = rect.x * vp.scale + vp.x;
  const y = rect.y * vp.scale + vp.y;
  const w = rect.w * vp.scale;
  const h = rect.h * vp.scale;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  ctx.restore();
}
