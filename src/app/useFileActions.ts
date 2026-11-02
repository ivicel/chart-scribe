import { useCallback, useMemo } from 'react';
import { exportPngBytes } from '../core/export';
import { decodeImage } from '../core/image';
import { useEditor } from '../editor/store';
import { platform, type LoadedFile } from '../platform';

export interface FileActions {
  open: () => Promise<void>;
  paste: () => Promise<void>;
  exportPng: () => Promise<void>;
  applyFile: (file: LoadedFile) => Promise<void>;
  canReplace: () => Promise<boolean>;
}

export function useFileActions(): FileActions {
  const applyFile = useCallback(async (file: LoadedFile) => {
    const store = useEditor.getState();
    try {
      const doc = await decodeImage(file);
      store.setImage(doc);
      store.toast(`已打开 ${doc.name}`, 'success');
    } catch (error) {
      store.toast(error instanceof Error ? error.message : '无法读取图片', 'error');
    }
  }, []);

  const canReplace = useCallback(async () => {
    const store = useEditor.getState();
    if (!store.image || !store.dirty) return true;
    try {
      return await platform.confirm('当前标注尚未导出，继续操作会丢失这些标注。');
    } catch {
      return false;
    }
  }, []);

  const open = useCallback(async () => {
    if (!(await canReplace())) return;
    try {
      const file = await platform.openImage();
      if (file) await applyFile(file);
    } catch (error) {
      useEditor
        .getState()
        .toast(error instanceof Error ? error.message : '打开图片失败', 'error');
    }
  }, [applyFile, canReplace]);

  const paste = useCallback(async () => {
    if (!(await canReplace())) return;
    try {
      const file = await platform.readClipboardImage();
      if (!file) {
        useEditor.getState().toast('剪贴板里没有图片', 'info');
        return;
      }
      await applyFile(file);
    } catch (error) {
      useEditor
        .getState()
        .toast(error instanceof Error ? error.message : '读取剪贴板失败', 'error');
    }
  }, [applyFile, canReplace]);

  const exportPng = useCallback(async () => {
    const store = useEditor.getState();
    if (!store.image) return;
    try {
      const bytes = await exportPngBytes(store.image, store.shapes, store.exportScale);
      const base = store.image.name.replace(/\.[^.]+$/, '') || 'chart';
      const scaleTag = store.exportScale === 2 ? '@2x' : '';
      const saved = await platform.savePng(bytes, `${base}-annotated${scaleTag}.png`);
      if (saved) {
        store.markClean();
        store.toast('已导出 PNG', 'success');
      }
    } catch (error) {
      store.toast(error instanceof Error ? error.message : '导出失败', 'error');
    }
  }, []);

  return useMemo(
    () => ({ open, paste, exportPng, applyFile, canReplace }),
    [open, paste, exportPng, applyFile, canReplace],
  );
}
