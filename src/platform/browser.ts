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

export const browserPlatform: Platform = {
  isDesktop: false,

  openImage() {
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
