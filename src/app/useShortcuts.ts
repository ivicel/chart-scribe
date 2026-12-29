import { useEffect } from 'react';
import { useEditor } from '../editor/store';
import type { FileActions } from './useFileActions';

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function useShortcuts(actions: FileActions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditable(event.target)) return;

      const store = useEditor.getState();
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod) {
        switch (key) {
          case 'z':
            event.preventDefault();
            if (event.shiftKey) store.redo();
            else store.undo();
            return;
          case 'y':
            event.preventDefault();
            store.redo();
            return;
          case 'd':
            event.preventDefault();
            store.duplicateSelection();
            return;
          case 'a':
            event.preventDefault();
            store.selectAll();
            return;
          case 'c':
            event.preventDefault();
            store.copySelection();
            return;
          case 'o':
            event.preventDefault();
            void actions.open();
            return;
          case 'v':
            event.preventDefault();
            // Shape clipboard wins; otherwise fall back to pasting a screenshot.
            if (store.clipboard.length > 0) store.pasteClipboard();
            else void actions.paste();
            return;
          case 'e':
            event.preventDefault();
            void actions.exportPng();
            return;
          case 's':
            event.preventDefault();
            void actions.overwriteOriginal();
            return;
          case ']':
            event.preventDefault();
            store.reorder('up');
            return;
          case '[':
            event.preventDefault();
            store.reorder('down');
            return;
          default:
            return;
        }
      }

      switch (key) {
        case 'v':
          store.setTool('select');
          break;
        case 'l':
          store.setTool('line');
          break;
        case 'h':
          store.setTool('hline');
          break;
        case 'r':
          store.setTool('zone');
          break;
        case 'c':
          store.setTool('channel');
          break;
        case 'n':
          store.setTool('marker');
          break;
        case 'm':
          store.setTool('fib');
          break;
        case 't':
          store.setTool('text');
          break;
        case 'b':
          store.setTool('smudge');
          break;
        case 'delete':
        case 'backspace':
          event.preventDefault();
          store.deleteSelection();
          break;
        case 'escape':
          store.clearSelection();
          store.setTool('select');
          break;
        case 'arrowleft':
        case 'arrowright':
        case 'arrowup':
        case 'arrowdown': {
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          const unit = store.image ? store.image.width / 1000 : 1;
          const delta = step * unit;
          store.nudge(
            key === 'arrowleft' ? -delta : key === 'arrowright' ? delta : 0,
            key === 'arrowup' ? -delta : key === 'arrowdown' ? delta : 0,
          );
          break;
        }
        case '0':
          store.fit();
          break;
        case '1':
          store.zoomTo(1);
          break;
        case '+':
        case '=':
          store.zoomAt(1.25, { x: store.viewSize.w / 2, y: store.viewSize.h / 2 });
          break;
        case '-':
        case '_':
          store.zoomAt(1 / 1.25, { x: store.viewSize.w / 2, y: store.viewSize.h / 2 });
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [actions]);
}
