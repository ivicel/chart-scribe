import type { FibAnchor, StyleDefaults } from '../core/types';

export const PALETTE = [
  '#22c55e',
  '#ef4444',
  '#3b82f6',
  '#f59e0b',
  '#a855f7',
  '#e5e7eb',
  '#14b8a6',
];

export const DEFAULT_STYLE: StyleDefaults = {
  color: '#22c55e',
  width: 2,
  dash: 'solid',
  fillOpacity: 0.12,
  fontSize: 13,
  radius: 12,
  arrow: false,
  ratios: [0.3, 0.5, 1, 2],
  fibAnchor: 'end',
};

export interface RatioPreset {
  id: string;
  label: string;
  ratios: number[];
  anchor: FibAnchor;
}

export const RATIO_PRESETS: RatioPreset[] = [
  { id: 'mm', label: 'MM 目标', ratios: [0.3, 0.5, 1, 2], anchor: 'end' },
  { id: 'retrace', label: 'Fib 回撤', ratios: [0.382, 0.5, 0.618, 0.786], anchor: 'start' },
  { id: 'extension', label: 'Fib 扩展', ratios: [1, 1.272, 1.618, 2, 2.618], anchor: 'end' },
];

const KEY = 'trading-pic.defaults.v1';

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadDefaults(): StyleDefaults {
  const store = storage();
  if (!store) return { ...DEFAULT_STYLE, ratios: [...DEFAULT_STYLE.ratios] };
  try {
    const raw = store.getItem(KEY);
    if (!raw) return { ...DEFAULT_STYLE, ratios: [...DEFAULT_STYLE.ratios] };
    const parsed = JSON.parse(raw) as Partial<StyleDefaults>;
    const ratios =
      Array.isArray(parsed.ratios) && parsed.ratios.length > 0
        ? parsed.ratios.filter((r): r is number => typeof r === 'number' && Number.isFinite(r))
        : [...DEFAULT_STYLE.ratios];
    return { ...DEFAULT_STYLE, ...parsed, ratios };
  } catch {
    return { ...DEFAULT_STYLE, ratios: [...DEFAULT_STYLE.ratios] };
  }
}

export function saveDefaults(style: StyleDefaults): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(KEY, JSON.stringify(style));
  } catch {
    // ignore quota / privacy mode failures
  }
}
