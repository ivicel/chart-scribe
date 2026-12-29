import type { LoadedFile, Platform } from './types';
import { IMAGE_EXTENSIONS, isImagePath, mimeFromName, toArrayBuffer } from './types';

type Invoke = <T>(
  cmd: string,
  args?: Record<string, unknown> | number[] | ArrayBuffer | Uint8Array,
  options?: { headers?: HeadersInit },
) => Promise<T>;

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const api = await import('@tauri-apps/api/core');
  const fn = api.invoke as Invoke;
  return fn<T>(cmd, args);
}

function asArrayBuffer(value: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (value instanceof ArrayBuffer) return value;
  return toArrayBuffer(value);
}

/**
 * Write bytes through Tauri's raw-body IPC. Passing a Uint8Array payload avoids
 * the multi-megabyte base64 JSON argument that used to fail on macOS WKWebView.
 * The target path rides in a percent-encoded request header so non-ASCII paths
 * survive the HTTP header rules.
 */
async function writeBytes(path: string, bytes: Uint8Array): Promise<void> {
  const api = await import('@tauri-apps/api/core');
  const fn = api.invoke as Invoke;
  await fn<void>('write_file_bytes', bytes, {
    headers: { 'x-chart-scribe-path': encodeURIComponent(path) },
  });
}

async function fileFromPath(path: string): Promise<LoadedFile> {
  const raw = await invoke<ArrayBuffer | Uint8Array>('read_file_bytes', { path });
  const bytes = asArrayBuffer(raw);
  const name = path.split(/[\\/]/).pop() || 'image';
  return { bytes, mime: mimeFromName(name), name, path };
}

export const tauriPlatform: Platform = {
  isDesktop: true,

  async openImage() {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const selected = await open({
      title: '打开图表截图',
      multiple: false,
      directory: false,
      filters: [{ name: '图片', extensions: IMAGE_EXTENSIONS }],
    });
    const path = Array.isArray(selected) ? selected[0] : selected;
    if (!path) return null;
    return fileFromPath(path);
  },

  async readClipboardImage() {
    const raw = await invoke<ArrayBuffer | Uint8Array>('read_clipboard_image');
    const bytes = asArrayBuffer(raw);
    if (bytes.byteLength === 0) return null;
    return { bytes, mime: 'image/png', name: 'clipboard.png' };
  },

  async savePng(bytes, suggestedName) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const path = await save({
      title: '导出 PNG',
      defaultPath: suggestedName,
      filters: [{ name: 'PNG 图片', extensions: ['png'] }],
    });
    if (!path) return false;
    await writeBytes(path, bytes);
    return true;
  },

  canOverwrite(image) {
    return typeof image.path === 'string' && image.path.length > 0;
  },

  async overwriteOriginal(bytes, image) {
    if (!image.path) throw new Error('当前图片没有原文件路径，无法覆盖原图');
    await writeBytes(image.path, bytes);
    return true;
  },

  async confirm(message, title) {
    const { ask } = await import('@tauri-apps/plugin-dialog');
    return ask(message, {
      title: title ?? 'ChartScribe · 图表手记',
      kind: 'warning',
      okLabel: '继续',
      cancelLabel: '取消',
    });
  },

  onCloseRequested(handler) {
    void (async () => {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().onCloseRequested(async (event) => {
          const allowed = await handler();
          if (!allowed) event.preventDefault();
        });
      } catch {
        // window events unavailable (browser preview)
      }
    })();
  },

  onFileDrop(handler) {
    let unlisten: (() => void) | null = null;
    let disposed = false;
    void (async () => {
      try {
        const { getCurrentWebview } = await import('@tauri-apps/api/webview');
        const off = await getCurrentWebview().onDragDropEvent((event) => {
          if (event.payload.type !== 'drop') return;
          const path = event.payload.paths.find(isImagePath);
          if (!path) return;
          void fileFromPath(path)
            .then(handler)
            .catch(() => undefined);
        });
        if (disposed) off();
        else unlisten = off;
      } catch {
        // ignore
      }
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  },
};
