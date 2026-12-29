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

  it('seeds non-text tools from a legacy global color but keeps text red', () => {
    const legacy: Record<string, unknown> = { ...DEFAULT_STYLE, color: '#3b82f6' };
    delete legacy.toolColors;
    installStorage({ 'chart-scribe.defaults.v3': JSON.stringify(legacy) });
    const loaded = loadDefaults();
    for (const [key, value] of Object.entries(loaded.toolColors)) {
      expect(value).toBe(key === 'text' ? '#ef4444' : '#3b82f6');
    }
  });

  it('gives text notes a red default and a transparent background', () => {
    installStorage({});
    const loaded = loadDefaults();
    expect(loaded.toolColors.text).toBe('#ef4444');
    expect(loaded.textFillOpacity).toBe(0);
    // Zone / channel fill default is untouched.
    expect(loaded.fillOpacity).toBe(0.12);
  });

  it('keeps a user-picked text color and background', () => {
    installStorage({
      'chart-scribe.defaults.v3': JSON.stringify({
        ...DEFAULT_STYLE,
        textFillOpacity: 0.24,
        toolColors: { ...DEFAULT_STYLE.toolColors, text: '#a855f7' },
      }),
    });
    const loaded = loadDefaults();
    expect(loaded.toolColors.text).toBe('#a855f7');
    expect(loaded.textFillOpacity).toBe(0.24);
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
