import { describe, expect, it } from 'vitest';
import { formatArgb, normalizeHex6, parseColor, toCssRgb } from '../core/color';

describe('ARGB color parsing', () => {
  it('parses #AARRGGBB', () => {
    const parsed = parseColor('#80FF0000');
    expect(parsed?.color).toBe('#ff0000');
    expect(parsed?.alpha).toBeCloseTo(128 / 255, 5);
  });

  it('parses 0x-prefixed ARGB', () => {
    const parsed = parseColor('0x7F22C55E');
    expect(parsed?.color).toBe('#22c55e');
    expect(parsed?.alpha).toBeCloseTo(127 / 255, 5);
  });

  it('keeps alpha unset for 6-digit RGB', () => {
    const parsed = parseColor('#FF0000');
    expect(parsed?.color).toBe('#ff0000');
    expect(parsed?.alpha).toBeNull();
  });

  it('expands short hex', () => {
    expect(parseColor('#f00')?.color).toBe('#ff0000');
  });

  it('parses rgb() and rgba()', () => {
    expect(parseColor('rgb(34, 197, 94)')).toEqual({ color: '#22c55e', alpha: null });
    expect(parseColor('rgba(34, 197, 94, 0.25)')?.alpha).toBeCloseTo(0.25);
    expect(parseColor('rgba(34, 197, 94, 25%)')?.alpha).toBeCloseTo(0.25);
  });

  it('rejects invalid colors', () => {
    expect(parseColor('#GG0000')).toBeNull();
    expect(parseColor('green-ish')).toBeNull();
    expect(parseColor('#12345')).toBeNull();
  });

  it('formats back to uppercase ARGB', () => {
    expect(formatArgb('#22c55e', 0.5)).toBe('#8022C55E');
    expect(formatArgb('#22C55E', 1)).toBe('#FF22C55E');
    expect(formatArgb('#22c55e', 0)).toBe('#0022C55E');
  });

  it('normalizes input', () => {
    expect(normalizeHex6('0x22C55E')).toBe('#22c55e');
    expect(normalizeHex6('#abc')).toBe('#aabbcc');
    expect(normalizeHex6('#abcd')).toBeNull();
  });

  it('renders CSS rgba for previews', () => {
    expect(toCssRgb('#22c55e', 0.5)).toBe('rgba(34, 197, 94, 0.5)');
  });
});
