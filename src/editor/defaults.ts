import type { StyleDefaults } from '../core/types';

export const PALETTE = [
  '#ef4444', // red
  '#22c55e', // green
  '#3b82f6', // blue
  '#eab308', // yellow
  '#f97316', // orange
  '#a855f7', // purple
  '#ffffff', // white
  '#94a3b8', // gray
];

export const DEFAULT_STYLE: StyleDefaults = {
  color: '#22c55e',
  alpha: 1,
  width: 1.0,
  dash: 'solid',
  fillOpacity: 0.12,
  fontSize: 13,
  radius: 12,
  brushWidth: 24,
  arrow: false,
  ratios: [0, 0.5, 1],
  zoneBorderWidth: 0,
  channelBorderWidth: 0,
};

export interface RatioPreset {
  id: string;
  label: string;
  ratios: number[];
}

export const RATIO_PRESETS: RatioPreset[] = [
  { id: 'mm', label: 'MM 目标', ratios: [0, 0.5, 1] },
  { id: 'retrace', label: 'Fib 回撤', ratios: [0.382, 0.5, 0.618, 0.786] },
  { id: 'extension', label: 'Fib 扩展', ratios: [1, 1.272, 1.618, 2, 2.618] },
];

const KEY = 'trading-pic.defaults.v3';
const LEGACY_MM_RATIOS = [0.3, 0.5, 1, 2];
/** Old keys plus the default width they used, so an untouched default can move to 1.0. */
const LEGACY_KEYS: Array<[key: string, oldDefaultWidth: number]> = [
  ['trading-pic.defaults.v2', 1.5],
  ['trading-pic.defaults.v1', 2],
];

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

function normalize(raw: string, oldDefaultWidth?: number): StyleDefaults | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StyleDefaults>;
    const savedRatios =
      Array.isArray(parsed.ratios) && parsed.ratios.length > 0
        ? parsed.ratios.filter((r): r is number => typeof r === 'number' && Number.isFinite(r))
        : [...DEFAULT_STYLE.ratios];
    // The old MM preset was 30/50/100/200; move it to the new 0/50/100 default.
    const isLegacyMm =
      savedRatios.length === LEGACY_MM_RATIOS.length &&
      savedRatios.every((r, i) => Math.abs(r - LEGACY_MM_RATIOS[i]!) < 1e-9);
    const ratios = isLegacyMm ? [...DEFAULT_STYLE.ratios] : savedRatios;
    // Move the previous default width to 1.0 once; keep a user's custom value.
    const width =
      typeof parsed.width === 'number' && parsed.width !== oldDefaultWidth
        ? parsed.width
        : DEFAULT_STYLE.width;
    return {
      ...DEFAULT_STYLE,
      ...parsed,
      width,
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
      const normalized = normalize(current);
      if (normalized) return normalized;
    }
    for (const [legacyKey, oldDefaultWidth] of LEGACY_KEYS) {
      const legacy = store.getItem(legacyKey);
      if (!legacy) continue;
      const migrated = normalize(legacy, oldDefaultWidth);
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
