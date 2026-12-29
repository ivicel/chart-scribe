import { useEffect, useRef, useState } from 'react';
import { formatArgb, normalizeHex6, parseColor } from '../core/color';
import type { LineShape, ToolId } from '../core/types';
import { PALETTE, RATIO_PRESETS } from '../editor/defaults';
import { useEditor } from '../editor/store';
import { Icon } from './Icon';

const TOOL_LABELS: Record<ToolId, string> = {
  select: '选择',
  line: '线段',
  hline: '水平线',
  zone: '区间',
  channel: '通道',
  marker: '序号',
  text: '文字备注',
  fib: 'MM / Fibonacci',
  smudge: '涂抹',
};

const TOOL_HINTS: Record<ToolId, string> = {
  select: '拖动形状移动；拖动白色手柄改形状（按住 Shift 吸附 0°/45°/90°，区间角点保持正方形）；Shift 点选多选；空白拖拽框选。',
  line: '点击起点 → 移动鼠标 → 点击终点；也可以按住拖拽。Shift 吸附 0°/45°/90°，画线和拖动端点时都生效。画完保持当前工具，可继续画下一条；Esc 或右键回到选择工具。',
  hline: '点击或拖拽确定价格水平，水平线贯穿整幅图。画完可继续画下一条；Esc 或右键回到选择工具。',
  zone: '点击两个对角，或按住拖拽；Shift 约束为正方形（画新区间或拖动角点）。边框默认 0，选中后调“线宽”可加边框。',
  channel: '依次点击：起点 → 方向终点 → 宽度；第二点后先显示默认宽度背景，第三点调整。边框默认 0，选中后可加边框。',
  marker: '点击落点自动编号；选中后可在面板里直接改序号；“重置序号为 1”会把选中的序号设为 1，其他已有编号不变，之后新点的序号从 2 重新开始。',
  text: '点击画布直接输入文字备注：Enter 确认（Shift+Enter 换行），Esc 结束编辑并回到选择工具（已输入的文字保留）。确认后可继续点击添加下一条；选择工具下双击文字可重新编辑，拖动可移动。',
  fib: '按住从起点拖到终点，或点击起点再点击终点；0% 在起点、100% 在终点，标签在右侧，不画斜线。选中后可拖动右侧圆点调整百分比，点击面板里的百分比可直接修改。',
  smudge: '按住拖拽框选，或点击两个角画一个矩形遮住图片上的文字/水印；把颜色调成图表背景色最自然，不透明度可调。',
};

function num(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function ratioText(r: number): string {
  const percent = r * 100;
  return `${Number.isInteger(percent) ? percent : Number(percent.toFixed(1))}%`;
}

export function Inspector() {
  const selection = useEditor((s) => s.selection);
  const shapes = useEditor((s) => s.shapes);
  const style = useEditor((s) => s.style);
  const tool = useEditor((s) => s.tool);
  const setStyle = useEditor((s) => s.setStyle);
  const setToolWidth = useEditor((s) => s.setToolWidth);
  const setTextBackground = useEditor((s) => s.setTextBackground);
  const setLabel = useEditor((s) => s.setLabel);
  const setText = useEditor((s) => s.setText);
  const setMarkerNote = useEditor((s) => s.setMarkerNote);
  const setRatios = useEditor((s) => s.setRatios);
  const setLineFlag = useEditor((s) => s.setLineFlag);
  const setMarkerNumber = useEditor((s) => s.setMarkerNumber);
  const resetMarkerNumbers = useEditor((s) => s.resetMarkerNumbers);
  const clipboard = useEditor((s) => s.clipboard);
  const canPaste = useEditor((s) => s.image !== null);
  const copySelection = useEditor((s) => s.copySelection);
  const pasteClipboard = useEditor((s) => s.pasteClipboard);
  const deleteSelection = useEditor((s) => s.deleteSelection);
  const reorder = useEditor((s) => s.reorder);

  const [customRatio, setCustomRatio] = useState('');
  const [editingRatio, setEditingRatio] = useState<{ index: number; value: string } | null>(null);
  const cancelRatioEdit = useRef(false);
  const [argbText, setArgbText] = useState('');
  const [argbEditing, setArgbEditing] = useState(false);
  const [seqText, setSeqText] = useState('');
  const [seqEditing, setSeqEditing] = useState(false);

  const selected = shapes.filter((s) => selection.includes(s.id));
  const single = selected.length === 1 ? selected[0] : null;
  const marker = single && single.type === 'marker' ? single : null;
  const textShape = single && single.type === 'text' ? single : null;
  const lines = selected.filter((s): s is LineShape => s.type === 'line');
  const fibs = selected.filter((s) => s.type === 'fib');
  const hasSelection = selected.length > 0;

  const color = single?.style.color ?? selected[0]?.style.color ?? style.color;
  const alpha = single?.style.alpha ?? selected[0]?.style.alpha ?? style.alpha;
  const defaultWidth =
    !hasSelection && tool === 'zone'
      ? style.zoneBorderWidth
      : !hasSelection && tool === 'channel'
        ? style.channelBorderWidth
        : style.width;
  const width = single?.style.width ?? selected[0]?.style.width ?? defaultWidth;
  const dash = single?.style.dash ?? selected[0]?.style.dash ?? style.dash;
  const fillOpacity = single?.style.fillOpacity ?? selected[0]?.style.fillOpacity ?? style.fillOpacity;
  const radius = single?.style.radius ?? selected[0]?.style.radius ?? style.radius;
  const fontSize = single?.style.fontSize ?? selected[0]?.style.fontSize ?? style.fontSize;
  const arrow = lines.length > 0 ? lines.some((l) => l.arrow) : style.arrow;
  const extendLeft = lines.length > 0 && lines.some((l) => l.extendLeft);
  const extendRight = lines.length > 0 && lines.some((l) => l.extendRight);

  const textContext = hasSelection ? selected.every((s) => s.type === 'text') : tool === 'text';
  // New text notes use their own background default (transparent), independent of zone/channel fills.
  const textBackgroundDefault = textContext && !hasSelection;
  const fillValue = textBackgroundDefault ? style.textFillOpacity : fillOpacity;
  const showFib = fibs.length > 0 || (!hasSelection && tool !== 'smudge' && tool !== 'text');
  const fibRatios = fibs[0]?.ratios ?? style.ratios;
  const fillRelevant = hasSelection
    ? selected.some((s) => s.type === 'zone' || s.type === 'channel' || s.type === 'text')
    : tool !== 'smudge';
  const borderWidthRelevant =
    selected.some((s) => s.type === 'zone' || s.type === 'channel') ||
    (!hasSelection && (tool === 'zone' || tool === 'channel'));
  // Smudge masks and text notes have no stroke width to adjust.
  const widthRelevant = hasSelection
    ? selected.some((s) => s.type !== 'smudge' && s.type !== 'text')
    : tool !== 'smudge' && tool !== 'text';
  const dashRelevant = hasSelection
    ? selected.some((s) => s.type !== 'smudge' && s.type !== 'text')
    : tool !== 'smudge' && tool !== 'text';
  const radiusRelevant = hasSelection
    ? selected.some((s) => s.type === 'marker')
    : tool !== 'smudge' && tool !== 'text';
  const arrowRelevant = hasSelection ? lines.length > 0 : tool !== 'smudge' && tool !== 'text';

  useEffect(() => {
    if (!argbEditing) setArgbText(formatArgb(color, alpha));
  }, [color, alpha, argbEditing]);

  useEffect(() => {
    if (!seqEditing) setSeqText(marker ? String(marker.seq) : '');
  }, [marker, seqEditing]);

  const commitArgb = (value: string) => {
    setArgbText(value);
    const parsed = parseColor(value);
    if (!parsed) return;
    setStyle(parsed.alpha === null ? { color: parsed.color } : { color: parsed.color, alpha: parsed.alpha });
  };

  const addRatio = () => {
    const percent = num(customRatio, Number.NaN);
    if (!Number.isFinite(percent) || percent < 0) return;
    const value = percent / 100;
    const next = Array.from(new Set([...fibRatios, value])).sort((a, b) => a - b);
    setRatios(next);
    setCustomRatio('');
  };

  const commitRatio = (index: number) => {
    if (!editingRatio) return;
    const percent = num(editingRatio.value, Number.NaN);
    setEditingRatio(null);
    if (!Number.isFinite(percent) || percent < 0) return;
    const value = percent / 100;
    const next = Array.from(
      new Set(fibRatios.map((ratio, i) => (i === index ? value : ratio))),
    ).sort((a, b) => a - b);
    setRatios(next);
  };

  return (
    <aside className="inspector">
      <div className="panel">
        <div className="panel-title">
          {hasSelection ? `已选中 ${selected.length} 个标注` : `${TOOL_LABELS[tool]}工具`}
        </div>
        <div className="panel-hint">
          {hasSelection ? '样式修改会应用到选中对象。' : '当前修改的是新标注的默认样式。'}
        </div>

        <div className="button-row">
          <button
            type="button"
            className="small-btn"
            onClick={copySelection}
            disabled={!hasSelection}
            title="复制选中标注（Ctrl+C）"
          >
            <Icon name="copy" size={15} /> 复制
          </button>
          <button
            type="button"
            className="small-btn"
            onClick={pasteClipboard}
            disabled={clipboard.length === 0 || !canPaste}
            title={clipboard.length === 0 ? '先复制标注（Ctrl+C）' : '粘贴标注（Ctrl+V）'}
          >
            <Icon name="paste" size={15} /> 粘贴
          </button>
          <button type="button" className="small-btn" onClick={deleteSelection} disabled={!hasSelection}>
            <Icon name="trash" size={15} /> 删除
          </button>
          <button
            type="button"
            className="icon-btn small"
            title="上移一层"
            disabled={!hasSelection}
            onClick={() => reorder('up')}
          >
            <Icon name="up" size={15} />
          </button>
          <button
            type="button"
            className="icon-btn small"
            title="下移一层"
            disabled={!hasSelection}
            onClick={() => reorder('down')}
          >
            <Icon name="down" size={15} />
          </button>
        </div>

        {single && !textShape && (
          <label className="field">
            <span>标签</span>
            <input
              type="text"
              value={single.label ?? ''}
              placeholder="可选文字"
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
        )}
        {textShape && (
          <label className="field">
            <span>文字</span>
            <textarea
              className="text-note-input"
              rows={Math.min(8, Math.max(2, textShape.text.split(/\r?\n/).length))}
              value={textShape.text}
              placeholder="输入文字备注，可换行"
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        )}
      </div>

      {marker && (
        <div className="panel">
          <div className="panel-title">序号 #{marker.seq}</div>
          <label className="field">
            <span>序号</span>
            <input
              type="number"
              min={1}
              step={1}
              value={seqEditing ? seqText : String(marker.seq)}
              title="直接修改这个序号的数字；允许重复，点“重置序号”可重新排"
              onFocus={() => {
                setSeqEditing(true);
                setSeqText(String(marker.seq));
              }}
              onChange={(e) => {
                setSeqText(e.target.value);
                const parsed = Number(e.target.value);
                if (Number.isInteger(parsed) && parsed >= 1) setMarkerNumber(marker.id, parsed);
              }}
              onBlur={() => setSeqEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
          </label>
          <label className="field">
            <span>备注</span>
            <input
              type="text"
              value={marker.note ?? ''}
              placeholder="例如 H2 / ii / 突破"
              onChange={(e) => setMarkerNote(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="small-btn"
            onClick={() => resetMarkerNumbers(marker.id)}
            title="把选中的序号设为 1，其他已有编号不变；之后新点的序号从 2、3、4… 重新开始"
          >
            重置序号为 1
          </button>
        </div>
      )}

      <div className="panel">
        <div className="panel-title">样式</div>

        <div className="field">
          <span>颜色</span>
          <div className="swatches">
            {PALETTE.map((item) => (
              <button
                key={item}
                type="button"
                className={`swatch${color === item ? ' is-active' : ''}`}
                style={{ background: item }}
                title={item}
                onClick={() => setStyle({ color: item })}
              />
            ))}
            <input
              type="color"
              className="color-input"
              value={normalizeHex6(color) ?? '#22c55e'}
              title="自定义颜色"
              onChange={(e) => setStyle({ color: e.target.value })}
            />
          </div>
        </div>

        <label className="field">
          <span>不透明度</span>
          <div className="slider-row">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={alpha}
              onChange={(e) => setStyle({ alpha: Number(e.target.value) })}
            />
            <span className="value">{Math.round(alpha * 100)}%</span>
          </div>
        </label>

        <label className="field">
          <span>ARGB</span>
          <input
            type="text"
            className="mono-input"
            spellCheck={false}
            value={argbText}
            placeholder="#AARRGGBB"
            title="8 位格式 #AARRGGBB（前两位是透明度），也支持 #RRGGBB / rgb() / rgba()"
            onFocus={() => setArgbEditing(true)}
            onBlur={() => {
              setArgbEditing(false);
              setArgbText(formatArgb(color, alpha));
            }}
            onChange={(e) => commitArgb(e.target.value)}
          />
        </label>

        {widthRelevant && (
          <label className="field">
            <span>{borderWidthRelevant ? '边框宽' : '线宽'}</span>
            <div className="slider-row">
              <input
                type="range"
                min={0}
                max={6}
                step={0.5}
                value={width}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (hasSelection) setStyle({ width: next });
                  else setToolWidth(next);
                }}
              />
              <span className="value">{width.toFixed(1)}</span>
            </div>
          </label>
        )}

        {textContext && (
          <label className="field">
            <span>字号</span>
            <div className="slider-row">
              <input
                type="range"
                min={8}
                max={40}
                step={1}
                value={fontSize}
                onChange={(e) => setStyle({ fontSize: Number(e.target.value) })}
              />
              <span className="value">{Math.round(fontSize)}</span>
            </div>
          </label>
        )}

        {dashRelevant && (
          <label className="field">
            <span>线型</span>
            <select value={dash} onChange={(e) => setStyle({ dash: e.target.value as 'solid' | 'dash' | 'dot' })}>
              <option value="solid">实线</option>
              <option value="dash">虚线</option>
              <option value="dot">点线</option>
            </select>
          </label>
        )}

        {fillRelevant && (
          <label className="field">
            <span>{textContext ? '背景' : '填充'}</span>
            <div className="slider-row">
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.02}
                value={fillValue}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (textBackgroundDefault) setTextBackground(next);
                  else setStyle({ fillOpacity: next });
                }}
              />
              <span className="value">{Math.round(fillValue * 100)}%</span>
            </div>
          </label>
        )}

        {radiusRelevant && (
          <label className="field">
            <span>序号大小</span>
            <div className="slider-row">
              <input
                type="range"
                min={7}
                max={22}
                step={1}
                value={radius}
                onChange={(e) => setStyle({ radius: Number(e.target.value) })}
              />
              <span className="value">{Math.round(radius)}</span>
            </div>
          </label>
        )}

        {arrowRelevant && (
          <label className="check">
            <input type="checkbox" checked={arrow} onChange={(e) => setLineFlag('arrow', e.target.checked)} />
            <span>线段显示箭头</span>
          </label>
        )}
        {lines.length > 0 && (
          <div className="check-row">
            <label className="check">
              <input
                type="checkbox"
                checked={extendLeft}
                onChange={(e) => setLineFlag('extendLeft', e.target.checked)}
              />
              <span>向左延伸</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={extendRight}
                onChange={(e) => setLineFlag('extendRight', e.target.checked)}
              />
              <span>向右延伸</span>
            </label>
          </div>
        )}
      </div>

      {showFib && (
        <div className="panel">
          <div className="panel-title">MM / 斐波那契目标位</div>
          <div className="panel-hint">
            百分比按“起点 0% → 终点 100%”计算；默认 0% / 50% / 100%，标签显示在右侧，不画斜线。点击百分比可修改，选中 MM 后可拖动右侧圆点调整。
          </div>

          <div className="chip-row">
            {RATIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="chip-btn"
                onClick={() => setRatios(preset.ratios)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="chip-row">
            {fibRatios.map((r, index) =>
              editingRatio?.index === index ? (
                <input
                  key={`edit-${index}`}
                  type="number"
                  className="ratio-input"
                  step={0.1}
                  autoFocus
                  value={editingRatio.value}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => setEditingRatio({ index, value: e.target.value })}
                  onBlur={() => {
                    if (cancelRatioEdit.current) {
                      cancelRatioEdit.current = false;
                      return;
                    }
                    commitRatio(index);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRatio(index);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelRatioEdit.current = true;
                      setEditingRatio(null);
                    }
                  }}
                />
              ) : Math.abs(r) < 1e-9 || Math.abs(r - 1) < 1e-9 ? (
                <div className="ratio-chip is-fixed" key={`${r}-${index}`} title="起点/终点固定百分比">
                  <span className="ratio-label">{ratioText(r)}</span>
                </div>
              ) : (
                <div className="ratio-chip" key={`${r}-${index}`}>
                  <button
                    type="button"
                    className="ratio-label"
                    title="点击修改百分比"
                    onClick={() => {
                      cancelRatioEdit.current = false;
                      setEditingRatio({
                        index,
                        value: String(Number.isInteger(r * 100) ? r * 100 : Number((r * 100).toFixed(2))),
                      });
                    }}
                  >
                    {ratioText(r)}
                  </button>
                  <button
                    type="button"
                    className="chip-x"
                    title="移除"
                    aria-label={`移除 ${ratioText(r)}`}
                    onClick={() => {
                      if (fibRatios.length <= 1) return;
                      setRatios(fibRatios.filter((_, i) => i !== index));
                    }}
                  >
                    ×
                  </button>
                </div>
              ),
            )}
          </div>

          <div className="inline-add">
            <input
              type="number"
              step={0.1}
              value={customRatio}
              placeholder="自定义百分比，如 61.8"
              onChange={(e) => setCustomRatio(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addRatio();
              }}
            />
            <button type="button" className="small-btn" onClick={addRatio}>
              添加
            </button>
          </div>
        </div>
      )}

      <div className="panel panel-hint">
        <div className="panel-title">操作提示</div>
        <p>{TOOL_HINTS[tool]}</p>
        <p className="muted">
          画完保持当前工具，可连续绘制 · Esc / 右键回到选择工具 · 滚轮缩放 · 空格拖拽平移 · 0 适配 · 1 实际大小 · Del 删除 · Ctrl+Z 撤销
        </p>
      </div>
    </aside>
  );
}
