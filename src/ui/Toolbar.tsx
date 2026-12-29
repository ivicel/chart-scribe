import { useEditor } from '../editor/store';
import type { ToolId } from '../core/types';
import { platform } from '../platform';
import { Icon, type IconName } from './Icon';

const TOOLS: { id: ToolId; label: string; icon: IconName; shortcut: string }[] = [
  { id: 'select', label: '选择', icon: 'select', shortcut: 'V' },
  { id: 'line', label: '线段', icon: 'line', shortcut: 'L' },
  { id: 'hline', label: '水平线', icon: 'hline', shortcut: 'H' },
  { id: 'zone', label: '区间', icon: 'zone', shortcut: 'R' },
  { id: 'channel', label: '通道', icon: 'channel', shortcut: 'C' },
  { id: 'marker', label: '序号', icon: 'marker', shortcut: 'N' },
  { id: 'text', label: '文字备注', icon: 'text', shortcut: 'T' },
  { id: 'fib', label: 'MM / Fib', icon: 'fib', shortcut: 'M' },
  { id: 'smudge', label: '涂抹', icon: 'smudge', shortcut: 'B' },
];

export function Toolbar({
  onOpen,
  onExport,
  onOverwrite,
}: {
  onOpen: () => void;
  onExport: () => void;
  onOverwrite: () => void;
}) {
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const scale = useEditor((s) => s.viewport.scale);
  const viewSize = useEditor((s) => s.viewSize);
  const fit = useEditor((s) => s.fit);
  const zoomAt = useEditor((s) => s.zoomAt);
  const zoomTo = useEditor((s) => s.zoomTo);
  const image = useEditor((s) => s.image);
  const exportScale = useEditor((s) => s.exportScale);
  const setExportScale = useEditor((s) => s.setExportScale);
  const canOverwrite = useEditor(
    (s) => s.image !== null && s.image.mime === 'image/png' && platform.canOverwrite(s.image),
  );

  const center = { x: viewSize.w / 2, y: viewSize.h / 2 };

  return (
    <header className="toolbar">
      <div className="brand">
        <span className="brand-mark">CS</span>
        <span className="brand-name">ChartScribe</span>
        <span className="brand-sub">· 图表手记</span>
      </div>

      <div className="toolbar-group" role="toolbar" aria-label="工具">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`icon-btn${tool === item.id ? ' is-active' : ''}`}
            title={`${item.label} (${item.shortcut})`}
            onClick={() => setTool(item.id)}
          >
            <Icon name={item.icon} />
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          type="button"
          className="icon-btn"
          title="撤销 (Ctrl+Z)"
          disabled={!canUndo}
          onClick={undo}
        >
          <Icon name="undo" />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="重做 (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={redo}
        >
          <Icon name="redo" />
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group zoom-group">
        <button type="button" className="icon-btn" title="缩小 (-)" onClick={() => zoomAt(1 / 1.25, center)}>
          <Icon name="zoomOut" />
        </button>
        <span className="zoom-value">{Math.round(scale * 100)}%</span>
        <button type="button" className="icon-btn" title="放大 (+)" onClick={() => zoomAt(1.25, center)}>
          <Icon name="zoomIn" />
        </button>
        <button type="button" className="icon-btn" title="适配窗口 (0)" onClick={fit}>
          <Icon name="fit" />
        </button>
        <button type="button" className="icon-btn" title="实际大小 (1)" onClick={() => zoomTo(1)}>
          <span className="text-icon">1:1</span>
        </button>
      </div>

      <div className="toolbar-spacer" />

      <div className="toolbar-group">
        <button type="button" className="text-btn" onClick={onOpen} title="打开图片 (Ctrl+O)">
          <Icon name="open" size={16} />
          打开
        </button>
        <select
          className="select"
          value={exportScale}
          onChange={(e) => setExportScale(Number(e.target.value) === 2 ? 2 : 1)}
          title="导出倍数"
        >
          <option value={1}>1x</option>
          <option value={2}>2x</option>
        </select>
        <button
          type="button"
          className="primary-btn"
          onClick={onExport}
          disabled={!image}
          title="导出 PNG (Ctrl+E)"
        >
          <Icon name="export" size={16} />
          导出 PNG
        </button>
        <button
          type="button"
          className="text-btn"
          onClick={onOverwrite}
          disabled={!canOverwrite}
          title={
            canOverwrite
              ? '覆盖原图 (Ctrl+S)：按原始 1x 尺寸写回源 PNG 文件，无法撤销'
              : '覆盖原图需要打开本地 PNG 原文件（粘贴、拖入或非 PNG 图片不可用）'
          }
        >
          <Icon name="save" size={16} />
          覆盖原图
        </button>
      </div>
    </header>
  );
}
