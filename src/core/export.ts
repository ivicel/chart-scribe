import { drawScene } from './render';
import type { ImageDoc, Shape, ShapeEnv } from './types';

export const MAX_EXPORT_DIMENSION = 16384;

export async function exportPngBytes(image: ImageDoc, shapes: Shape[], scale: 1 | 2): Promise<Uint8Array> {
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  if (width > MAX_EXPORT_DIMENSION || height > MAX_EXPORT_DIMENSION) {
    throw new Error(`导出尺寸 ${width}×${height} 超出限制，请使用 1x 导出`);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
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

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('生成 PNG 失败');
  const buffer = await blob.arrayBuffer();
  canvas.width = 0;
  canvas.height = 0;
  return new Uint8Array(buffer);
}
