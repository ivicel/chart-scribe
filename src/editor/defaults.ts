import type { StyleDefaults } from '../core/types';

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
  alpha: 1,
  width: 1.5,
  dash: 'solid',
  fillOpacity: 0.12,
  fontSize: 13,
  radius: 12,
  arrow: false,
  ratios: [0.3, 0.5, 1, 2],
  zoneBorderWidth: 0,
  channelBorderWidth: 0,
};

export interface RatioPreset {
  id: string;
  label: string;
  ratios: number[];
}

export const RATIO_PRESETS: RatioPreset[] = [
  { id: 'mm', label: 'MM 目标', ratios: [0.3, 0.5, 1, 2] },
  { id: 'retrace', label: 'Fib 回撤', ratios: [0.382, 0.5, 0.618, 0.786] },
  { id: 'extension', label: 'Fib 扩展', ratios: [1, 1.272, 1.618, 2, 2.618] },
];

const KEY = 'trading-pic.defaults.v2';
const LEGACY_KEY = 'trading-pic.defaults.v1';

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function baseDefaults(): StyleDefaults {
  return { ...DEFAULT_STYLE, ratios: [...DEFAULT_STYLE.ratios] };
}

function normalize(raw: string, forceNewWidth: boolean): StyleDefaults | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StyleDefaults>;
    const ratios =
      Array.isArray(parsed.ratios) && parsed.ratios.length > 0
        ? parsed.ratios.filter((r): r is number => typeof r === 'number' && Number.isFinite(r))
        : [...DEFAULT_STYLE.ratios];
    return {
      ...DEFAULT_STYLE,
      ...parsed,
      // v1 stored the old 2.0 default; migrate it once to the new 1.5 default.
      width: forceNewWidth || typeof parsed.width !== 'number' ? DEFAULT_STYLE.width : parsed.width,
      ratios,
    };
  } catch {
    return null;
  }
}

export function loadDefaults(): StyleDefaults {
  const store = storage();
  if (!store) return baseDefaults();
  try {
    const current = store.getItem(KEY);
    if (current) {
      const normalized = normalize(current, false);
      if (normalized) return normalized;
    }
    const legacy = store.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = normalize(legacy, true);
      if (migrated) {
        store.setItem(KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // fall through to defaults
  }
  return baseDefaults();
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
