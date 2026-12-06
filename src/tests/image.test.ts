import { describe, expect, it } from 'vitest';
import { sniffImageMime } from '../core/image';

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values);
}

function text(value: string): number[] {
  return Array.from(value, (char) => char.charCodeAt(0));
}

describe('sniffImageMime', () => {
  it('recognizes the formats the editor supports', () => {
    expect(sniffImageMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({
      mime: 'image/png',
      label: 'PNG',
      supported: true,
    });
    expect(sniffImageMime(bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10))).toMatchObject({
      mime: 'image/jpeg',
      supported: true,
    });
    expect(sniffImageMime(bytes(...text('GIF89a')))).toMatchObject({ mime: 'image/gif', supported: true });
    expect(sniffImageMime(bytes(0x42, 0x4d, 0x36, 0x00))).toMatchObject({ mime: 'image/bmp', supported: true });
    expect(
      sniffImageMime(bytes(...text('RIFF'), 0x00, 0x00, 0x00, 0x00, ...text('WEBP'))),
    ).toMatchObject({ mime: 'image/webp', supported: true });
  });

  it('detects formats the editor cannot open, so the error can name them', () => {
    expect(
      sniffImageMime(bytes(0x00, 0x00, 0x00, 0x18, ...text('ftypheic'), 0x00, 0x00)),
    ).toEqual({ mime: 'image/heic', label: 'HEIC / HEIF', supported: false });
    expect(sniffImageMime(bytes(0x49, 0x49, 0x2a, 0x00, 0x08, 0x00))).toMatchObject({
      mime: 'image/tiff',
      supported: false,
    });
    expect(sniffImageMime(bytes(...text('%PDF-1.7')))).toMatchObject({
      mime: 'application/pdf',
      supported: false,
    });
  });

  it('returns null for unknown or too-short data', () => {
    expect(sniffImageMime(bytes(0x12, 0x34, 0x56, 0x78, 0x9a))).toBeNull();
    expect(sniffImageMime(bytes(0x89, 0x50))).toBeNull();
  });
});
