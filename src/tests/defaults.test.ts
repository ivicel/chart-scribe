import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STYLE, loadDefaults, saveDefaults } from '../editor/defaults';

function installStorage(entries: Record<string, string>): Map<string, string> {
  const data = new Map(Object.entries(entries));
  const storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => data.delete(key),
    setItem: (key: string, value: string) => data.set(key, value),
  };
  vi.stubGlobal('localStorage', storage);
  return data;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('default style migration', () => {
  it('moves the old MM preset to 0/50/100', () => {
    installStorage({
      'chart-scribe.defaults.v3': JSON.stringify({
        ...DEFAULT_STYLE,
        ratios: [0.3, 0.5, 1, 2],
      }),
    });
    expect(loadDefaults().ratios).toEqual([0, 0.5, 1]);
  });

  it('migrates the old trading-pic storage key', () => {
    const data = installStorage({
      'trading-pic.defaults.v3': JSON.stringify({
        ...DEFAULT_STYLE,
        ratios: [0.3, 0.5, 1, 2],
      }),
    });
    expect(loadDefaults().ratios).toEqual([0, 0.5, 1]);
    expect(data.has('chart-scribe.defaults.v3')).toBe(true);
  });

  it('persists the last picked color for the next launch', () => {
    installStorage({});
    saveDefaults({ ...DEFAULT_STYLE, color: '#ef4444' });
    expect(loadDefaults().color).toBe('#ef4444');
  });

  it('seeds every tool from a legacy global color', () => {
    const legacy: Record<string, unknown> = { ...DEFAULT_STYLE, color: '#ef4444' };
    delete legacy.toolColors;
    installStorage({ 'chart-scribe.defaults.v3': JSON.stringify(legacy) });
    const loaded = loadDefaults();
    expect(new Set(Object.values(loaded.toolColors))).toEqual(new Set(['#ef4444']));
  });

  it('keeps a custom MM preset', () => {
    installStorage({
      'chart-scribe.defaults.v3': JSON.stringify({
        ...DEFAULT_STYLE,
        ratios: [0.382, 0.618],
      }),
    });
    expect(loadDefaults().ratios).toEqual([0.382, 0.618]);
  });
});
