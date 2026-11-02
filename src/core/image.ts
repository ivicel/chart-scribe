import type { ImageDoc } from './types';

export const MAX_PIXELS = 40_000_000;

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

export async function decodeImage(file: {
  bytes: ArrayBuffer;
  mime: string;
  name: string;
}): Promise<ImageDoc> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await withTimeout(
      createImageBitmap(new Blob([file.bytes], { type: file.mime }), { imageOrientation: 'from-image' }),
      20_000,
      '图片解码超时',
    );
  } catch {
    throw new Error('无法解码图片，请确认格式为 PNG / JPG / WebP / BMP');
  }

  const pixels = bitmap.width * bitmap.height;
  if (pixels > MAX_PIXELS) {
    const factor = Math.sqrt(MAX_PIXELS / pixels);
    const width = Math.max(1, Math.floor(bitmap.width * factor));
    const height = Math.max(1, Math.floor(bitmap.height * factor));
    try {
      const resized = await createImageBitmap(bitmap, {
        resizeWidth: width,
        resizeHeight: height,
        resizeQuality: 'high',
      });
      bitmap.close();
      bitmap = resized;
    } catch {
      // keep the original bitmap when resizing is unavailable
    }
  }

  return {
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    name: file.name,
    mime: file.mime,
  };
}
