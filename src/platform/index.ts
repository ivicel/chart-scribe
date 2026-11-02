import { browserPlatform } from './browser';
import { tauriPlatform } from './tauri';
import type { Platform } from './types';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export const platform: Platform = isTauri() ? tauriPlatform : browserPlatform;

export type { LoadedFile, Platform } from './types';
