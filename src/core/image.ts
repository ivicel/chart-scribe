import type { ImageDoc, ImageSource } from './types';

export const MAX_PIXELS = 40_000_000;

const DECODE_TIMEOUT_MS = 20_000;

interface ImageSignature {
  mime: string;
  label: string;
  supported: boolean;
  matches: (bytes: Uint8Array) => boolean;
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  let text = '';
  for (let i = 0; i < length; i += 1) {
    const value = bytes[offset + i];
    if (value === undefined) return text;
    text += String.fromCharCode(value);
  }
  return text;
}

function has(bytes: Uint8Array, offset: number, values: number[]): boolean {
  return values.every((value, index) => bytes[offset + index] === value);
}

/**
 * Magic-byte signatures, checked in order. Used to override the MIME type that
 * comes from the file extension: a `.png` that is really a WebP/HEIC/TIFF is a
 * common source of "cannot decode" reports.
 */
const SIGNATURES: ImageSignature[] = [
  {
    mime: 'image/png',
    label: 'PNG',
    supported: true,
    matches: (b) => has(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    mime: 'image/jpeg',
    label: 'JPEG',
    supported: true,
    matches: (b) => has(b, 0, [0xff, 0xd8, 0xff]),
  },
  {
    mime: 'image/gif',
    label: 'GIF',
    supported: true,
    matches: (b) => asciiAt(b, 0, 4) === 'GIF8',
  },
  {
    mime: 'image/bmp',
    label: 'BMP',
    supported: true,
    matches: (b) => has(b, 0, [0x42, 0x4d]),
  },
  {
    mime: 'image/webp',
    label: 'WebP',
    supported: true,
    matches: (b) => asciiAt(b, 0, 4) === 'RIFF' && asciiAt(b, 8, 4) === 'WEBP',
  },
  {
    mime: 'image/heic',
    label: 'HEIC / HEIF',
    supported: false,
    matches: (b) =>
      asciiAt(b, 4, 4) === 'ftyp' &&
      ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].includes(asciiAt(b, 8, 4)),
  },
  {
    mime: 'image/avif',
    label: 'AVIF',
    supported: false,
    matches: (b) => asciiAt(b, 4, 4) === 'ftyp' && ['avif', 'avis'].includes(asciiAt(b, 8, 4)),
  },
  {
    mime: 'image/tiff',
    label: 'TIFF',
    supported: false,
    matches: (b) =>
      has(b, 0, [0x49, 0x49, 0x2a, 0x00]) || has(b, 0, [0x4d, 0x4d, 0x00, 0x2a]),
  },
  {
    mime: 'image/svg+xml',
    label: 'SVG',
    supported: false,
    matches: (b) => /^\s*<(\?xml|svg)/i.test(asciiAt(b, 0, 64)),
  },
  {
    mime: 'application/pdf',
    label: 'PDF',
    supported: false,
    matches: (b) => asciiAt(b, 0, 4) === '%PDF',
  },
];

export interface SniffedImage {
  mime: string;
  label: string;
  supported: boolean;
}

export function sniffImageMime(bytes: Uint8Array): SniffedImage | null {
  if (bytes.byteLength < 4) return null;
  const match = SIGNATURES.find((signature) => signature.matches(bytes));
  return match ? { mime: match.mime, label: match.label, supported: match.supported } : null;
}

export function releaseImage(source: ImageSource): void {
  if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
    source.close();
    return;
  }
  if (typeof HTMLCanvasElement !== 'undefined' && source instanceof HTMLCanvasElement) {
    source.width = 0;
    source.height = 0;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function reasonOf(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

/** Scale an already-decoded image down so it fits the MAX_PIXELS budget. */
function rasterize(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const pixels = Math.max(1, width * height);
  const factor = pixels > MAX_PIXELS ? Math.sqrt(MAX_PIXELS / pixels) : 1;
  const targetWidth = Math.max(1, Math.round(width * factor));
  const targetHeight = Math.max(1, Math.round(height * factor));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建解码画布');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  return canvas;
}

/**
 * Preferred path. WebKit is picky here: builds older than Safari 16.4 only have
 * the replaced `none` value for `imageOrientation`, so they throw a TypeError
 * when given `from-image` — even though the file is a perfectly valid PNG.
 */
async function decodeWithBitmap(blob: Blob, useOrientationOption: boolean): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== 'function') {
    throw new Error('createImageBitmap 不可用（WebView 版本过旧）');
  }
  try {
    return useOrientationOption
      ? await createImageBitmap(blob, { imageOrientation: 'from-image' })
      : await createImageBitmap(blob);
  } catch (error) {
    throw new Error(`createImageBitmap 失败（${reasonOf(error)}）`);
  }
}

/**
 * Portable fallback: decode through an <img> element and copy the pixels into a
 * canvas. Works on WKWebView versions where createImageBitmap(Blob) fails.
 * EXIF orientation and embedded color profiles are applied by the decoder.
 */
async function decodeWithElement(blob: Blob): Promise<HTMLCanvasElement> {
  if (typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('当前环境不支持 <img> 解码');
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    if (typeof image.decode === 'function') {
      await image.decode();
    } else {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('onerror'));
      });
    }
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('图片尺寸为 0');
    // Rasterize before the object URL is revoked: some WebKit builds drop the
    // decoded pixels once the URL disappears.
    return rasterize(image, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function decodeFailureMessage(
  sniffed: SniffedImage | null,
  problems: string[],
): string {
  if (sniffed && !sniffed.supported) {
    return `无法解码图片：检测到 ${sniffed.label} 格式，请转换为 PNG / JPG / WebP / BMP 后再试`;
  }
  const detected = sniffed ? `检测到 ${sniffed.label}` : '未能识别文件头';
  const reasons = [...new Set(problems)].slice(0, 2);
  const detail = reasons.length > 0 ? `；${reasons.join('；')}` : '';
  return `无法解码图片（${detected}）${detail}`;
}

export async function decodeImage(file: {
  bytes: ArrayBuffer;
  mime: string;
  name: string;
  path?: string;
  sourceId?: string;
}): Promise<ImageDoc> {
  const bytes = new Uint8Array(file.bytes);
  if (bytes.byteLength === 0) {
    throw new Error('图片文件为空（0 字节）');
  }

  const sniffed = sniffImageMime(bytes);
  // The extension is only a hint; decode the MIME type the bytes actually are.
  const mime = sniffed?.mime ?? file.mime ?? 'image/png';
  const blob = new Blob([bytes], { type: mime });

  let source: ImageSource | null = null;
  const problems: string[] = [];

  // Ordered from fastest to most compatible. The <img> path also applies EXIF
  // orientation, which old WKWebView builds cannot express via the bitmap API.
  const attempts: Array<() => Promise<ImageSource>> = [
    () => decodeWithBitmap(blob, true),
    () => decodeWithElement(blob),
    () => decodeWithBitmap(blob, false),
  ];

  for (const attempt of attempts) {
    try {
      source = await withTimeout(attempt(), DECODE_TIMEOUT_MS, '图片解码超时');
      break;
    } catch (error) {
      problems.push(reasonOf(error));
    }
  }

  if (!source) {
    console.warn('[chart-scribe] 图片解码失败', file.name, problems);
    throw new Error(decodeFailureMessage(sniffed, problems));
  }

  if (source.width * source.height > MAX_PIXELS) {
    const downscaled = rasterize(source, source.width, source.height);
    releaseImage(source);
    source = downscaled;
  }

  return {
    bitmap: source,
    width: source.width,
    height: source.height,
    name: file.name,
    mime,
    ...(file.path ? { path: file.path } : {}),
    ...(file.sourceId ? { sourceId: file.sourceId } : {}),
  };
}
