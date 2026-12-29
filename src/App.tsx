import { useEffect } from 'react';
import { useFileActions } from './app/useFileActions';
import { useShortcuts } from './app/useShortcuts';
import { useEditor } from './editor/store';
import { platform } from './platform';
import { CanvasStage } from './stage/CanvasStage';
import { EmptyState } from './ui/EmptyState';
import { Inspector } from './ui/Inspector';
import { StatusBar } from './ui/StatusBar';
import { Toasts } from './ui/Toasts';
import { Toolbar } from './ui/Toolbar';

export default function App() {
  const image = useEditor((s) => s.image);
  const dirty = useEditor((s) => s.dirty);
  const actions = useFileActions();
  useShortcuts(actions);

  useEffect(() => {
    return platform.onFileDrop((file) => {
      void (async () => {
        if (await actions.canReplace()) await actions.applyFile(file);
      })();
    });
  }, [actions]);

  useEffect(() => {
    platform.onCloseRequested(async () => {
      const store = useEditor.getState();
      if (!store.image || !store.dirty) return true;
      try {
        return await platform.confirm('当前标注尚未导出，确定关闭？');
      } catch {
        return false;
      }
    });
  }, []);

  useEffect(() => {
    document.title = image
      ? `${image.name}${dirty ? ' *' : ''} — ChartScribe · 图表手记`
      : 'ChartScribe · 图表手记';
  }, [image, dirty]);

  return (
    <div className="app">
      <Toolbar
        onOpen={() => void actions.open()}
        onExport={() => void actions.exportPng()}
        onOverwrite={() => void actions.overwriteOriginal()}
      />
      <div className="main">
        <section className="stage-area">
          {image ? (
            <CanvasStage />
          ) : (
            <EmptyState onOpen={() => void actions.open()} onPaste={() => void actions.paste()} />
          )}
        </section>
        <Inspector />
      </div>
      <StatusBar />
      <Toasts />
    </div>
  );
}
