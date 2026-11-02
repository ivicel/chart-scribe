import { useEditor } from '../editor/store';

export function StatusBar() {
  const image = useEditor((s) => s.image);
  const cursor = useEditor((s) => s.cursor);
  const scale = useEditor((s) => s.viewport.scale);
  const selection = useEditor((s) => s.selection);
  const dirty = useEditor((s) => s.dirty);

  return (
    <footer className="statusbar">
      <div className="status-left">
        {image ? (
          <>
            <span className="status-name" title={image.name}>
              {image.name}
            </span>
            <span className="status-sep">·</span>
            <span>
              {image.width}×{image.height}
            </span>
          </>
        ) : (
          <span className="muted">未打开图片</span>
        )}
      </div>

      <div className="status-center">
        {cursor ? (
          <span>
            X {Math.round(cursor.x)} · Y {Math.round(cursor.y)}
          </span>
        ) : (
          <span className="muted">空格 + 拖拽平移，滚轮缩放</span>
        )}
      </div>

      <div className="status-right">
        <span>{Math.round(scale * 100)}%</span>
        <span className="status-sep">·</span>
        <span>{selection.length > 0 ? `选中 ${selection.length}` : '未选中'}</span>
        <span className={`dirty-dot${dirty ? ' is-dirty' : ''}`} title={dirty ? '有未导出的修改' : '已导出'} />
      </div>
    </footer>
  );
}
