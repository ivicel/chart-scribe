import type { LoadedFile, Platform } from './types';
import { IMAGE_EXTENSIONS, isImagePath, mimeFromName, toArrayBuffer } from './types';

type Invoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const api = await import('@tauri-apps/api/core');
  const fn = api.invoke as Invoke;
  return fn<T>(cmd, args);
}

function asArrayBuffer(value: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (value instanceof ArrayBuffer) return value;
  return toArrayBuffer(value);
}

async function bytesToBase64(bytes: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : '');
    };
    reader.onerror = () => reject(reader.error ?? new Error('base64 编码失败'));
    reader.readAsDataURL(new Blob([toArrayBuffer(bytes)]));
  });
}

async function fileFromPath(path: string): Promise<LoadedFile> {
  const raw = await invoke<ArrayBuffer | Uint8Array>('read_file_bytes', { path });
  const bytes = asArrayBuffer(raw);
  const name = path.split(/[\\/]/).pop() || 'image';
  return { bytes, mime: mimeFromName(name), name };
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
    const dataB64 = await bytesToBase64(bytes);
    await invoke('write_file_b64', { path, dataB64 });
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
