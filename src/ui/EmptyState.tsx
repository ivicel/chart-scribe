import { Icon } from './Icon';

export function EmptyState({ onOpen, onPaste }: { onOpen: () => void; onPaste: () => void }) {
  return (
    <div className="empty">
      <div className="empty-card">
        <div className="empty-icon">
          <Icon name="image" size={30} />
        </div>
        <h1>把图表截图拖进来</h1>
        <p>
          支持 PNG / JPG / WebP / BMP。也可以从 TradingView 截图后直接
          <span className="nowrap">
            <kbd>Ctrl</kbd> + <kbd>V</kbd>
          </span>
          粘贴。
        </p>
        <div className="empty-actions">
          <button type="button" className="primary-btn" onClick={onOpen}>
            <Icon name="open" size={16} />
            打开图片
          </button>
          <button type="button" className="text-btn" onClick={onPaste}>
            粘贴截图
          </button>
        </div>
        <ul className="empty-features">
          <li>
            <span className="dot" style={{ background: '#22c55e' }} />
            线段 / 水平线 / 延长线
          </li>
          <li>
            <span className="dot" style={{ background: '#3b82f6' }} />
            震荡区间 / 平行通道
          </li>
          <li>
            <span className="dot" style={{ background: '#f59e0b' }} />
            自动递增序号标注
          </li>
          <li>
            <span className="dot" style={{ background: '#a855f7' }} />
            MM / 斐波那契目标位
          </li>
          <li>
            <span className="dot" style={{ background: '#14b8a6' }} />
            涂抹遮挡图片文字
          </li>
        </ul>
      </div>
    </div>
  );
}
