export interface LoadedFile {
  bytes: ArrayBuffer;
  mime: string;
  name: string;
}

export interface Platform {
  isDesktop: boolean;
  openImage: () => Promise<LoadedFile | null>;
  readClipboardImage: () => Promise<LoadedFile | null>;
  savePng: (bytes: Uint8Array, suggestedName: string) => Promise<boolean>;
  confirm: (message: string, title?: string) => Promise<boolean>;
  onCloseRequested: (handler: () => Promise<boolean>) => void;
  onFileDrop: (handler: (file: LoadedFile) => void) => () => void;
}

export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'];

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  bmp: 'image/bmp',
  gif: 'image/gif',
};

export function extensionOf(name: string): string {
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index + 1).toLowerCase() : '';
}

export function mimeFromName(name: string): string {
  return MIME_BY_EXT[extensionOf(name)] ?? 'image/png';
}

export function isImagePath(path: string): boolean {
  return IMAGE_EXTENSIONS.includes(extensionOf(path));
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return copy as ArrayBuffer;
}
