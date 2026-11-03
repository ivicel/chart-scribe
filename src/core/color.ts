import { clamp } from './math';

export interface ParsedColor {
  /** normalized `#rrggbb` */
  color: string;
  /** 0..1 alpha when the input carried one, otherwise null */
  alpha: number | null;
}

const HEX_RE = /^[0-9a-f]+$/i;
const RGB_FN_RE =
  /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/i;

function expandShortHex(hex: string): string {
  return hex
    .split('')
    .map((ch) => ch + ch)
    .join('');
}

function parseAlpha(value: string | undefined): number | null {
  if (value === undefined) return null;
  const numeric = Number(value.replace('%', ''));
  if (!Number.isFinite(numeric)) return null;
  const alpha = value.includes('%') ? numeric / 100 : numeric;
  return clamp(alpha, 0, 1);
}

export function normalizeHex6(input: string): string | null {
  let raw = input.trim().replace(/^#/, '');
  if (raw.startsWith('0x') || raw.startsWith('0X')) raw = raw.slice(2);
  if (!HEX_RE.test(raw)) return null;
  if (raw.length === 3) raw = expandShortHex(raw);
  if (raw.length !== 6) return null;
  return `#${raw.toLowerCase()}`;
}

/** #AARRGGBB, #RRGGBB, #RGB, rgb(...), rgba(...) */
export function parseColor(input: string): ParsedColor | null {
  const value = input.trim();
  if (!value) return null;

  const fn = RGB_FN_RE.exec(value);
  if (fn) {
    const r = clamp(Number(fn[1]), 0, 255);
    const g = clamp(Number(fn[2]), 0, 255);
    const b = clamp(Number(fn[3]), 0, 255);
    const alpha = parseAlpha(fn[4]);
    const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return { color: `#${toHex(r)}${toHex(g)}${toHex(b)}`, alpha };
  }

  let raw = value.replace(/^#/, '');
  if (raw.startsWith('0x') || raw.startsWith('0X')) raw = raw.slice(2);
  if (!HEX_RE.test(raw)) return null;

  if (raw.length === 3) {
    return { color: `#${expandShortHex(raw.toLowerCase())}`, alpha: null };
  }
  if (raw.length === 6) {
    return { color: `#${raw.toLowerCase()}`, alpha: null };
  }
  if (raw.length === 8) {
    const alpha = clamp(parseInt(raw.slice(0, 2), 16) / 255, 0, 1);
    return { color: `#${raw.slice(2).toLowerCase()}`, alpha };
  }
  return null;
}

export function alphaHex(alpha: number): string {
  return Math.round(clamp(alpha, 0, 1) * 255)
    .toString(16)
    .padStart(2, '0');
}

export function formatArgb(color: string, alpha: number): string {
  const hex = normalizeHex6(color) ?? '#000000';
  return `#${alphaHex(alpha)}${hex.slice(1)}`.toUpperCase();
}

export function toCssRgb(color: string, alpha: number): string {
  const hex = normalizeHex6(color) ?? '#000000';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}
