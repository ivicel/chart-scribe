import { distance, rectFromPoints, unionRect } from '../math';
import type { FibShape, Handle, Point, Rect, ShapeEnv } from '../types';
import { applyStroke, drawTextWithHalo } from './common';

export interface FibLevel {
  r: number;
  y: number;
}

/** Ratios are positions along the leg: a = 0%, b = 100%. */
export function fibLevels(shape: FibShape): FibLevel[] {
  const dy = shape.b.y - shape.a.y;
  return shape.ratios.map((r) => ({ r, y: shape.a.y + r * dy }));
}

/** Include 0% and 100% so both endpoints always show a value. */
export function fibDisplayLevels(shape: FibShape): FibLevel[] {
  const out: FibLevel[] = [];
  const seen = new Set<number>();
  const add = (level: FibLevel) => {
    const key = Math.round(level.r * 1e6) / 1e6;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(level);
  };
  add({ r: 0, y: shape.a.y });
  for (const level of fibLevels(shape)) add(level);
  add({ r: 1, y: shape.b.y });
  return out.sort((p, q) => p.y - q.y);
}

export function fibRect(shape: FibShape): Rect {
  return rectFromPoints(shape.a, shape.b);
}

/** ratio multiplier -> "30%" */
export function formatRatio(r: number): string {
  const percent = r * 100;
  const text = Number.isInteger(percent) ? String(percent) : String(Number(percent.toFixed(1)));
  return `${text}%`;
}

export function drawFib(ctx: CanvasRenderingContext2D, shape: FibShape, env: ShapeEnv): void {
  const rect = fibRect(shape);
  const unit = env.unit;
  if (rect.w < 0.5 || rect.h < 0.5) return;

  const levels = fibDisplayLevels(shape);
  const fontPx = shape.style.fontSize * unit;
  const left = rect.x;
  const right = rect.x + rect.w;

  // No background fill, no side borders and no diagonal ruler: only levels and labels.
  ctx.save();
  applyStroke(ctx, shape.style, env, 1);
  for (const level of levels) {
    ctx.beginPath();
    ctx.moveTo(left, level.y);
    ctx.lineTo(right, level.y);
    ctx.stroke();
  }
  ctx.restore();

  // All percentages sit just outside the right end of the lines, as plain text.
  // Stack labels when levels are close so every configured percentage stays visible.
  const labelX = right + 6 * unit;
  const gap = fontPx * 1.45;
  let lastLabelY = Number.NEGATIVE_INFINITY;
  ctx.save();
  ctx.strokeStyle = shape.style.color;
  ctx.lineWidth = Math.max(0.8, shape.style.width * unit * 0.5);
  ctx.setLineDash([]);
  for (const level of levels) {
    let labelY = level.y;
    if (labelY < lastLabelY + gap) labelY = lastLabelY + gap;
    if (Math.abs(labelY - level.y) > 0.5) {
      ctx.beginPath();
      ctx.moveTo(right, level.y);
      ctx.lineTo(labelX - 2 * unit, labelY);
      ctx.stroke();
    }
    drawTextWithHalo(ctx, formatRatio(level.r), labelX, labelY, shape.style.color, fontPx, 'left', 400);
    lastLabelY = labelY;
  }
  ctx.restore();

  if (shape.label) {
    drawTextWithHalo(
      ctx,
      shape.label,
      left + 6 * unit,
      rect.y + 6 * unit + fontPx * 0.5,
      shape.style.color,
      fontPx,
      'left',
      400,
    );
  }
}

export function hitFib(shape: FibShape, p: Point, _env: ShapeEnv, tol: number): boolean {
  if (distance(shape.a, shape.b) > 0.5) {
    const ab = { x: shape.b.x - shape.a.x, y: shape.b.y - shape.a.y };
    const len2 = ab.x * ab.x + ab.y * ab.y;
    if (len2 > 0) {
      const t = Math.max(0, Math.min(1, ((p.x - shape.a.x) * ab.x + (p.y - shape.a.y) * ab.y) / len2));
      const proj = { x: shape.a.x + ab.x * t, y: shape.a.y + ab.y * t };
      if (distance(p, proj) <= tol) return true;
    }
  }
  const rect = fibRect(shape);
  if (p.x < rect.x - tol || p.x > rect.x + rect.w + tol) return false;
  for (const level of fibDisplayLevels(shape)) {
    if (Math.abs(p.y - level.y) <= tol) return true;
  }
  return false;
}

export function fibHandles(shape: FibShape): Handle[] {
  const rect = fibRect(shape);
  const right = rect.x + rect.w;
  const dy = shape.b.y - shape.a.y;
  const handles: Handle[] = [
    { id: 'a', point: shape.a, cursor: 'crosshair' },
    { id: 'b', point: shape.b, cursor: 'crosshair' },
  ];
  shape.ratios.forEach((ratio, index) => {
    if (Math.abs(ratio) < 1e-9 || Math.abs(ratio - 1) < 1e-9) return;
    handles.push({
      id: `r:${index}`,
      point: { x: right, y: shape.a.y + ratio * dy },
      cursor: 'ns-resize',
    });
  });
  return handles;
}

export function fibBounds(shape: FibShape, _env: ShapeEnv): Rect {
  const rect = fibRect(shape);
  let result = rect;
  for (const level of fibDisplayLevels(shape)) {
    result = unionRect(result, { x: rect.x, y: level.y, w: rect.w, h: 0 });
  }
  return result;
}

export function translateFib(shape: FibShape, dx: number, dy: number): FibShape {
  return {
    ...shape,
    a: { x: shape.a.x + dx, y: shape.a.y + dy },
    b: { x: shape.b.x + dx, y: shape.b.y + dy },
  };
}

export function moveFibHandle(shape: FibShape, handleId: string, p: Point): FibShape {
  if (handleId === 'a') return { ...shape, a: p };
  if (handleId === 'b') return { ...shape, b: p };
  if (handleId.startsWith('r:')) {
    const index = Number(handleId.slice(2));
    const dy = shape.b.y - shape.a.y;
    if (!Number.isInteger(index) || index < 0 || index >= shape.ratios.length) return shape;
    if (Math.abs(dy) < 0.5) return shape;
    const ratio = Math.min(10, Math.max(0.01, (p.y - shape.a.y) / dy));
    const ratios = shape.ratios.slice();
    ratios[index] = Number(ratio.toFixed(4));
    return { ...shape, ratios };
  }
  return shape;
}
