import type { Point, Rect } from './types';

export const EPS = 1e-6;

export function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function mul(a: Point, k: number): Point {
  return { x: a.x * k, y: a.y * k };
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y;
}

export function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x;
}

export function length(a: Point): number {
  return Math.hypot(a.x, a.y);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function normalize(a: Point): Point {
  const len = length(a);
  if (len < EPS) return { x: 0, y: 0 };
  return { x: a.x / len, y: a.y / len };
}

/** rotate 90 degrees clockwise in screen space (y down) */
export function perp(a: Point): Point {
  return { x: -a.y, y: a.x };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function pointAt(origin: Point, dir: Point, t: number): Point {
  return { x: origin.x + dir.x * t, y: origin.y + dir.y * t };
}

export function projectOnSegment(p: Point, a: Point, b: Point): { t: number; point: Point; dist: number } {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 < EPS ? 0 : clamp(dot(sub(p, a), ab) / len2, 0, 1);
  const point = pointAt(a, ab, t);
  return { t, point, dist: distance(p, point) };
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  return projectOnSegment(p, a, b).dist;
}

export function distToLine(p: Point, a: Point, b: Point): number {
  const ab = sub(b, a);
  const len = length(ab);
  if (len < EPS) return distance(p, a);
  return Math.abs(cross(sub(p, a), ab)) / len;
}

export function rectFromPoints(a: Point, b: Point): Rect {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function normalizeRect(r: Rect): Rect {
  return {
    x: r.w < 0 ? r.x + r.w : r.x,
    y: r.h < 0 ? r.y + r.h : r.y,
    w: Math.abs(r.w),
    h: Math.abs(r.h),
  };
}

export function rectContains(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function expandRect(r: Rect, m: number): Rect {
  return { x: r.x - m, y: r.y - m, w: r.w + m * 2, h: r.h + m * 2 };
}

export function unionRect(a: Rect | null, b: Rect): Rect {
  if (!a) return b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return { x, y, w: x2 - x, h: y2 - y };
}

export function rectCorners(r: Rect): Point[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
}

/**
 * Clip an infinite line / ray / segment against a rect.
 * `tMin`/`tMax` bound the parameter range: segment [0,1], ray [0,+inf], line [-inf,+inf].
 */
export function clipRayToRect(
  origin: Point,
  dir: Point,
  tMin: number,
  tMax: number,
  rect: Rect,
): [Point, Point] | null {
  if (Math.abs(dir.x) < EPS && Math.abs(dir.y) < EPS) return null;
  let t0 = tMin;
  let t1 = tMax;
  const p = [-dir.x, dir.x, -dir.y, dir.y];
  const q = [origin.x - rect.x, rect.x + rect.w - origin.x, origin.y - rect.y, rect.y + rect.h - origin.y];

  for (let i = 0; i < 4; i += 1) {
    const pi = p[i] as number;
    const qi = q[i] as number;
    if (Math.abs(pi) < EPS) {
      if (qi < 0) return null;
      continue;
    }
    const r = qi / pi;
    if (pi < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }

  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t0 > t1) return null;
  return [pointAt(origin, dir, t0), pointAt(origin, dir, t1)];
}

/** snap the point around `origin` to the nearest multiple of stepDeg */
export function angleSnap(origin: Point, p: Point, stepDeg = 45): Point {
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < EPS) return { x: p.x, y: p.y };
  const step = (stepDeg * Math.PI) / 180;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: origin.x + Math.cos(angle) * len, y: origin.y + Math.sin(angle) * len };
}

/** make a square corner from start `a` toward point `p` (used with shift for zones) */
export function squareCorner(a: Point, p: Point): Point {
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: a.x + (dx < 0 ? -size : size), y: a.y + (dy < 0 ? -size : size) };
}

export function formatNumber(v: number, digits = 1): string {
  const rounded = Math.round(v * 10 ** digits) / 10 ** digits;
  return String(rounded);
}
