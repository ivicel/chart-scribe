import { drawScene } from './render';
import type { ImageDoc, Shape, ShapeEnv } from './types';

export const MAX_EXPORT_DIMENSION = 16384;

/**
 * Some WebKit builds simply never invoke the toBlob callback. When that
 * happens we fall back to the synchronous toDataURL path instead of hanging.
 */
const BLOB_TIMEOUT_MS = 12_000;

/** Decode a base64 PNG data URL (the fallback encoder's output) into bytes. */
export function bytesFromDataUrl(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  if (comma < 0 || !dataUrl.slice(0, comma).includes(';base64')) {
    throw new Error('PNG 编码结果无效');
  }
  const base64 = dataUrl.slice(comma + 1);
  if (!base64) throw new Error('PNG 编码结果为空');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function encodeCanvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => {
    let settled = false;
    const finish = (value: Blob | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), BLOB_TIMEOUT_MS);
    try {
      canvas.toBlob((value) => finish(value), 'image/png');
    } catch {
      finish(null);
    }
  });

  if (blob && blob.size > 0) {
    return new Uint8Array(await blob.arrayBuffer());
  }

  // WKWebView on macOS is known to hand back null (or never call back) from
  // canvas.toBlob. toDataURL is synchronous and supported by older WebKit.
  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/png');
  } catch {
    throw new Error('生成 PNG 失败：图片过大或内存不足，请改用 1x 导出');
  }
  if (!dataUrl || dataUrl === 'data:,') {
    throw new Error('生成 PNG 失败：图片过大或内存不足，请改用 1x 导出');
  }
  return bytesFromDataUrl(dataUrl);
}

export async function exportPngBytes(image: ImageDoc, shapes: Shape[], scale: 1 | 2): Promise<Uint8Array> {
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  if (width > MAX_EXPORT_DIMENSION || height > MAX_EXPORT_DIMENSION) {
    throw new Error(`导出尺寸 ${width}×${height} 超出限制，请使用 1x 导出`);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建导出画布');

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image.bitmap, 0, 0, image.width, image.height);

    const env: ShapeEnv = {
      unit: image.width / 1000,
      scale,
      width: image.width,
      height: image.height,
    };
    drawScene(ctx, shapes, env);

    return await encodeCanvasPng(canvas);
  } finally {
    // Release the backing store even when encoding throws.
    canvas.width = 0;
    canvas.height = 0;
  }
}
