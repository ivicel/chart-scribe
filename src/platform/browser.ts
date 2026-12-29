import type { LoadedFile, Platform } from './types';
import { isImagePath, mimeFromName, toArrayBuffer } from './types';

function fileToLoaded(file: File): Promise<LoadedFile> {
  return file.arrayBuffer().then((bytes) => ({
    bytes,
    mime: file.type || mimeFromName(file.name),
    name: file.name,
  }));
}

function pickImageFile(files: FileList | null): File | null {
  if (!files) return null;
  for (const file of Array.from(files)) {
    if (file.type.startsWith('image/') || isImagePath(file.name)) return file;
  }
  return null;
}

/**
 * Chromium exposes the File System Access API, which hands us a writable
 * handle so "覆盖原图" can rewrite the very file the user picked. Browsers
 * without it fall back to a plain file input (read-only source).
 */
interface PickerWindow {
  showOpenFilePicker?: (options?: unknown) => Promise<FileSystemFileHandle[]>;
}

let writableSource: { id: string; handle: FileSystemFileHandle } | null = null;
let sourceCounter = 0;

type PickerResult = { kind: 'picked'; file: LoadedFile | null } | { kind: 'unsupported' };

async function pickWithFileSystemAccess(): Promise<PickerResult> {
  if (typeof window === 'undefined') return { kind: 'unsupported' };
  const picker = (window as unknown as PickerWindow).showOpenFilePicker;
  if (typeof picker !== 'function') return { kind: 'unsupported' };
  try {
    const handles = await picker({
      multiple: false,
      types: [
        {
          description: '图片',
          accept: {
            'image/png': ['.png'],
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/webp': ['.webp'],
            'image/bmp': ['.bmp'],
            'image/gif': ['.gif'],
          },
        },
      ],
    });
    const handle = handles[0];
    if (!handle) return { kind: 'picked', file: null };
    const file = await handle.getFile();
    sourceCounter += 1;
    writableSource = { id: `fs_${Date.now().toString(36)}_${sourceCounter}`, handle };
    const loaded = await fileToLoaded(file);
    return { kind: 'picked', file: { ...loaded, sourceId: writableSource.id } };
  } catch (error) {
    // The user closed the picker: not an error, and no fallback dialog.
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { kind: 'picked', file: null };
    }
    return { kind: 'unsupported' };
  }
}

function pickWithInput(): Promise<LoadedFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/bmp,image/gif';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      if (!file) {
        resolve(null);
        return;
      }
      void fileToLoaded(file).then(resolve, () => resolve(null));
    };

    input.addEventListener('change', () => {
      finish(input.files?.[0] ?? null);
    });
    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

export const browserPlatform: Platform = {
  isDesktop: false,

  async openImage() {
    const picked = await pickWithFileSystemAccess();
    if (picked.kind === 'picked') return picked.file;
    return pickWithInput();
  },

  async readClipboardImage() {
    if (!navigator.clipboard?.read) return null;
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith('image/'));
      if (!type) continue;
      const blob = await item.getType(type);
      return { bytes: await blob.arrayBuffer(), mime: type, name: 'clipboard.png' };
    }
    return null;
  },

  async savePng(bytes, suggestedName) {
    const blob = new Blob([toArrayBuffer(bytes)], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = suggestedName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  },

  canOverwrite(image) {
    return !!image.sourceId && writableSource?.id === image.sourceId;
  },

  async overwriteOriginal(bytes, image) {
    if (!image.sourceId || writableSource?.id !== image.sourceId) {
      throw new Error('当前图片没有可写的原文件，请使用“导出 PNG”');
    }
    const writable = await writableSource.handle.createWritable();
    try {
      await writable.write(new Blob([toArrayBuffer(bytes)], { type: 'image/png' }));
    } catch (error) {
      await writable.abort().catch(() => undefined);
      throw error;
    }
    await writable.close();
    return true;
  },

  async confirm(message) {
    return window.confirm(message);
  },

  onCloseRequested(handler) {
    window.addEventListener('beforeunload', (event) => {
      void handler().then((allowed) => {
        if (!allowed) {
          event.preventDefault();
          event.returnValue = '';
        }
      });
    });
  },

  onFileDrop(handler) {
    const onDragOver = (event: DragEvent) => {
      event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      const file = pickImageFile(event.dataTransfer?.files ?? null);
      if (file) void fileToLoaded(file).then(handler, () => undefined);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  },
};
