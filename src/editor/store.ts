import { create } from 'zustand';
import { makeMarker } from '../core/factories';
import { newId } from '../core/factories';
import { releaseImage } from '../core/image';
import { translateShape } from '../core/shapes';
import type {
  DrawToolId,
  ImageDoc,
  Point,
  Shape,
  ShapeStyle,
  StyleDefaults,
  ToolId,
  Viewport,
} from '../core/types';
import { fitViewport, zoomAt as zoomViewportAt, zoomTo as zoomViewportTo } from '../core/viewport';
import { loadDefaults, saveDefaults } from './defaults';

export interface Snapshot {
  shapes: Shape[];
  markerSeq: number;
}

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

export interface Size {
  w: number;
  h: number;
}

interface EditorState {
  image: ImageDoc | null;
  shapes: Shape[];
  selection: string[];
  /** Shapes copied with Ctrl+C; pasted with Ctrl+V. Not part of history. */
  clipboard: Shape[];
  tool: ToolId;
  lastColorTool: DrawToolId;
  style: StyleDefaults;
  viewport: Viewport;
  viewSize: Size;
  cursor: Point | null;
  markerSeq: number;
  dirty: boolean;
  exportScale: 1 | 2;
  past: Snapshot[];
  future: Snapshot[];
  toasts: Toast[];

  setImage: (image: ImageDoc) => void;
  setTool: (tool: ToolId) => void;
  setViewSize: (size: Size) => void;
  setViewport: (viewport: Viewport) => void;
  fit: () => void;
  zoomAt: (factor: number, screenPoint: Point) => void;
  zoomTo: (scale: number) => void;
  setCursor: (cursor: Point | null) => void;
  setExportScale: (scale: 1 | 2) => void;

  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  selectAll: () => void;
  clearSelection: () => void;

  addShape: (shape: Shape) => void;
  addMarker: (at: Point) => void;
  setShapes: (shapes: Shape[]) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  pasteClipboard: () => void;
  nudge: (dx: number, dy: number) => void;
  reorder: (direction: 'up' | 'down') => void;
  /** Restart numbering at this marker: it becomes 1, other existing numbers stay, next new marker is 2. */
  resetMarkerNumbers: (id: string) => void;
  /** Directly edit one marker's sequence number. Duplicates are allowed. */
  setMarkerNumber: (id: string, seq: number) => void;

  setStyle: (patch: Partial<ShapeStyle>) => void;
  /** Set the default width of the active tool (zone/channel have their own border width). */
  setToolWidth: (width: number) => void;
  /** Set the default background opacity for new text notes (0 = transparent). */
  setTextBackground: (opacity: number) => void;
  setLabel: (label: string) => void;
  /** Replace the text of the selected text notes. */
  setText: (text: string) => void;
  setMarkerNote: (note: string) => void;
  setRatios: (ratios: number[]) => void;
  setLineFlag: (flag: 'arrow' | 'extendLeft' | 'extendRight', value: boolean) => void;

  pushHistory: (before: Snapshot) => void;
  undo: () => void;
  redo: () => void;
  markClean: () => void;

  toast: (text: string, kind?: ToastKind) => void;
  dismissToast: (id: number) => void;
}

function snapshotOf(state: { shapes: Shape[]; markerSeq: number }): Snapshot {
  return { shapes: state.shapes, markerSeq: state.markerSeq };
}

function withStyle(shape: Shape, patch: Partial<ShapeStyle>): Shape {
  return { ...shape, style: { ...shape.style, ...patch } } as Shape;
}

function toolOfShape(shape: Shape): DrawToolId {
  switch (shape.type) {
    case 'line':
      return shape.horizontal ? 'hline' : 'line';
    case 'zone':
      return 'zone';
    case 'channel':
      return 'channel';
    case 'marker':
      return 'marker';
    case 'fib':
      return 'fib';
    case 'smudge':
      return 'smudge';
    case 'text':
      return 'text';
  }
}

let toastSeq = 0;

/** Shapes are plain JSON data, so a JSON round-trip is a safe deep copy everywhere. */
function copyShape(shape: Shape): Shape {
  return JSON.parse(JSON.stringify(shape)) as Shape;
}

/**
 * Deep-copy shapes with fresh ids, a uniform offset and new marker numbers.
 */
function cloneShapes(
  source: Shape[],
  offset: number,
  currentSeq: number,
): { clones: Shape[]; markerSeq: number } {
  let nextSeq = currentSeq;
  const clones = source.map((shape) => {
    const base = copyShape(shape);
    base.id = newId('cp');
    let clone = translateShape(base, offset, offset);
    if (clone.type === 'marker') {
      nextSeq += 1;
      clone = { ...clone, seq: nextSeq };
    }
    return clone;
  });
  return { clones, markerSeq: nextSeq };
}

/**
 * Insert clones while keeping smudge masks below annotated shapes.
 */
function withClonesBelowAnnotations(shapes: Shape[], clones: Shape[]): Shape[] {
  const smudgeClones = clones.filter((s) => s.type === 'smudge');
  const regularClones = clones.filter((s) => s.type !== 'smudge');
  return [...smudgeClones, ...shapes, ...regularClones];
}

export const useEditor = create<EditorState>((set, get) => {
  let coalesced: Snapshot | null = null;
  let coalesceTimer: ReturnType<typeof setTimeout> | null = null;
  /** How many times the current clipboard was pasted, to cascade repeated pastes. */
  let pasteCount = 0;

  const push = (before: Snapshot) => {
    set((state) => ({
      past: [...state.past, before].slice(-100),
      future: [],
    }));
  };

  const beginCoalesced = (before: Snapshot) => {
    if (!coalesced) coalesced = before;
    if (coalesceTimer) clearTimeout(coalesceTimer);
    coalesceTimer = setTimeout(() => {
      const pending = coalesced;
      coalesced = null;
      coalesceTimer = null;
      if (pending) push(pending);
    }, 450);
  };

  const flushCoalesced = () => {
    if (coalesceTimer) {
      clearTimeout(coalesceTimer);
      coalesceTimer = null;
    }
    const pending = coalesced;
    coalesced = null;
    if (pending) push(pending);
  };

  const commit = (before: Snapshot, partial: Partial<EditorState>) => {
    push(before);
    set({ ...partial, dirty: true });
  };

  return {
    image: null,
    shapes: [],
    selection: [],
    clipboard: [],
    tool: 'select',
    lastColorTool: 'line',
    style: loadDefaults(),
    viewport: { scale: 1, x: 0, y: 0 },
    viewSize: { w: 0, h: 0 },
    cursor: null,
    markerSeq: 0,
    dirty: false,
    exportScale: 1,
    past: [],
    future: [],
    toasts: [],

    setImage: (image) => {
      const { viewSize, image: previous } = get();
      if (previous && previous.bitmap !== image.bitmap) {
        releaseImage(previous.bitmap);
      }
      pasteCount = 0;
      set({
        image,
        shapes: [],
        selection: [],
        clipboard: [],
        markerSeq: 0,
        dirty: false,
        past: [],
        future: [],
        cursor: null,
        viewport: fitViewport(image.width, image.height, viewSize.w, viewSize.h),
      });
    },

    setTool: (tool) => {
      const state = get();
      if (tool === 'select') {
        set({ tool });
        return;
      }
      const color = state.style.toolColors[tool] ?? state.style.color;
      set({
        tool,
        lastColorTool: tool,
        style: { ...state.style, color },
      });
    },

    setViewSize: (size) => {
      const previous = get().viewSize;
      set({ viewSize: size });
      const { image } = get();
      if (image && (previous.w === 0 || previous.h === 0)) {
        set({ viewport: fitViewport(image.width, image.height, size.w, size.h) });
      }
    },

    setViewport: (viewport) => set({ viewport }),

    fit: () => {
      const { image, viewSize } = get();
      if (!image) return;
      set({ viewport: fitViewport(image.width, image.height, viewSize.w, viewSize.h) });
    },

    zoomAt: (factor, screenPoint) => {
      const { viewport } = get();
      set({ viewport: zoomViewportAt(viewport, screenPoint, factor) });
    },

    zoomTo: (scale) => {
      const { viewport, viewSize } = get();
      set({ viewport: zoomViewportTo(viewport, viewSize.w, viewSize.h, scale) });
    },

    setCursor: (cursor) => set({ cursor }),

    setExportScale: (exportScale) => set({ exportScale }),

    select: (ids) => set({ selection: ids }),

    toggleSelect: (id) => {
      const { selection } = get();
      set({
        selection: selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id],
      });
    },

    selectAll: () => set({ selection: get().shapes.map((s) => s.id) }),

    clearSelection: () => set({ selection: [] }),

    addShape: (shape) => {
      const state = get();
      // Smudge masks cover the image, so keep them below every annotation.
      const shapes = shape.type === 'smudge' ? [shape, ...state.shapes] : [...state.shapes, shape];
      commit(snapshotOf(state), {
        shapes,
        selection: [shape.id],
      });
    },

    addMarker: (at) => {
      const state = get();
      const seq = state.markerSeq + 1;
      const marker = makeMarker(at, seq, state.style);
      commit(snapshotOf(state), {
        shapes: [...state.shapes, marker],
        markerSeq: seq,
        selection: [marker.id],
      });
    },

    setShapes: (shapes) => set({ shapes, dirty: true }),

    deleteSelection: () => {
      const state = get();
      if (state.selection.length === 0) return;
      const shapes = state.shapes.filter((s) => !state.selection.includes(s.id));
      commit(snapshotOf(state), { shapes, selection: [] });
    },

    duplicateSelection: () => {
      const state = get();
      if (state.selection.length === 0) return;
      const unit = state.image ? state.image.width / 1000 : 1;
      const source = state.shapes.filter((s) => state.selection.includes(s.id));
      const { clones, markerSeq } = cloneShapes(source, 12 * unit, state.markerSeq);
      if (clones.length === 0) return;
      commit(snapshotOf(state), {
        shapes: withClonesBelowAnnotations(state.shapes, clones),
        markerSeq,
        selection: clones.map((s) => s.id),
      });
    },

    copySelection: () => {
      const state = get();
      const source = state.shapes.filter((s) => state.selection.includes(s.id));
      if (source.length === 0) return;
      pasteCount = 0;
      set({ clipboard: source.map(copyShape) });
      state.toast(`已复制 ${source.length} 个标注`, 'info');
    },

    pasteClipboard: () => {
      const state = get();
      if (!state.image || state.clipboard.length === 0) return;
      pasteCount += 1;
      const unit = state.image.width / 1000;
      const { clones, markerSeq } = cloneShapes(
        state.clipboard,
        12 * unit * pasteCount,
        state.markerSeq,
      );
      if (clones.length === 0) return;
      commit(snapshotOf(state), {
        shapes: withClonesBelowAnnotations(state.shapes, clones),
        markerSeq,
        selection: clones.map((s) => s.id),
      });
    },

    nudge: (dx, dy) => {
      const state = get();
      if (state.selection.length === 0) return;
      if (dx === 0 && dy === 0) return;
      const shapes = state.shapes.map((s) =>
        state.selection.includes(s.id) ? translateShape(s, dx, dy) : s,
      );
      commit(snapshotOf(state), { shapes });
    },

    reorder: (direction) => {
      const state = get();
      if (state.selection.length === 0) return;
      const selected = new Set(state.selection);
      const shapes = state.shapes.slice();
      if (direction === 'up') {
        for (let i = shapes.length - 2; i >= 0; i -= 1) {
          const current = shapes[i];
          const next = shapes[i + 1];
          if (current && next && selected.has(current.id) && !selected.has(next.id)) {
            shapes[i] = next;
            shapes[i + 1] = current;
          }
        }
      } else {
        for (let i = 1; i < shapes.length; i += 1) {
          const current = shapes[i];
          const previous = shapes[i - 1];
          if (current && previous && selected.has(current.id) && !selected.has(previous.id)) {
            shapes[i] = previous;
            shapes[i - 1] = current;
          }
        }
      }
      commit(snapshotOf(state), { shapes });
    },

    resetMarkerNumbers: (id) => {
      const state = get();
      const target = state.shapes.find((s) => s.id === id);
      if (!target || target.type !== 'marker') return;
      if (target.seq === 1 && state.markerSeq === 1) return;
      // Reset restarts the numbering: this marker becomes 1, every other
      // existing number stays untouched, and new markers continue from 2.
      const shapes = state.shapes.map((s) =>
        s.id === id && s.type === 'marker' ? { ...s, seq: 1 } : s,
      );
      commit(snapshotOf(state), { shapes, markerSeq: 1 });
    },

    setMarkerNumber: (id, seq) => {
      const state = get();
      const value = Math.round(seq);
      if (!Number.isFinite(seq) || value < 1) return;
      const target = state.shapes.find((s) => s.id === id);
      if (!target || target.type !== 'marker' || target.seq === value) return;
      beginCoalesced(snapshotOf(state));
      set({
        shapes: state.shapes.map((s) =>
          s.id === id && s.type === 'marker' ? { ...s, seq: value } : s,
        ),
        markerSeq: Math.max(state.markerSeq, value),
        dirty: true,
      });
    },

    setStyle: (patch) => {
      const state = get();
      if (state.selection.length === 0) {
        const style = { ...state.style, ...patch };
        if (patch.color) {
          // No selection: remember the color for the active drawing tool.
          const target = state.tool === 'select' ? state.lastColorTool : state.tool;
          style.toolColors = { ...state.style.toolColors, [target]: patch.color };
        }
        set({ style });
        saveDefaults(style);
        return;
      }

      let style = state.style;
      if (patch.color) {
        const toolColors = { ...state.style.toolColors };
        const changedTools = new Set<DrawToolId>();
        for (const shape of state.shapes) {
          if (!state.selection.includes(shape.id)) continue;
          const tool = toolOfShape(shape);
          toolColors[tool] = patch.color;
          changedTools.add(tool);
        }
        style = { ...state.style, toolColors };
        // Only update the default for the active tool when that tool was recolored.
        if (state.tool !== 'select' && changedTools.has(state.tool)) {
          style.color = patch.color;
        }
        saveDefaults(style);
      }
      beginCoalesced(snapshotOf(state));
      set({
        style,
        shapes: state.shapes.map((s) => (state.selection.includes(s.id) ? withStyle(s, patch) : s)),
        dirty: true,
      });
    },

    setToolWidth: (value) => {
      const state = get();
      const style = { ...state.style };
      if (state.tool === 'zone') style.zoneBorderWidth = value;
      else if (state.tool === 'channel') style.channelBorderWidth = value;
      else style.width = value;
      set({ style });
      saveDefaults(style);
    },

    setTextBackground: (opacity) => {
      const state = get();
      const value = Number.isFinite(opacity) ? Math.min(0.6, Math.max(0, opacity)) : 0;
      const style = { ...state.style, textFillOpacity: value };
      set({ style });
      saveDefaults(style);
    },

    setLabel: (label) => {
      const state = get();
      if (state.selection.length === 0) return;
      beginCoalesced(snapshotOf(state));
      set({
        shapes: state.shapes.map((s) =>
          state.selection.includes(s.id) ? ({ ...s, label } as Shape) : s,
        ),
        dirty: true,
      });
    },

    setText: (text) => {
      const state = get();
      if (state.selection.length === 0) return;
      beginCoalesced(snapshotOf(state));
      set({
        shapes: state.shapes.map((s) =>
          s.type === 'text' && state.selection.includes(s.id) ? { ...s, text } : s,
        ),
        dirty: true,
      });
    },

    setMarkerNote: (note) => {
      const state = get();
      const ids = state.selection;
      if (ids.length === 0) return;
      beginCoalesced(snapshotOf(state));
      set({
        shapes: state.shapes.map((s) =>
          s.type === 'marker' && ids.includes(s.id) ? { ...s, note } : s,
        ),
        dirty: true,
      });
    },

    setRatios: (ratios) => {
      const state = get();
      const cleaned = ratios.filter((r) => Number.isFinite(r) && r >= 0);
      if (state.selection.length === 0) {
        const style = { ...state.style, ratios: cleaned };
        set({ style });
        saveDefaults(style);
        return;
      }
      beginCoalesced(snapshotOf(state));
      set({
        shapes: state.shapes.map((s) =>
          s.type === 'fib' && state.selection.includes(s.id) ? { ...s, ratios: [...cleaned] } : s,
        ),
        dirty: true,
      });
    },

    setLineFlag: (flag, value) => {
      const state = get();
      if (state.selection.length > 0) {
        beginCoalesced(snapshotOf(state));
        set({
          shapes: state.shapes.map((s) =>
            s.type === 'line' && state.selection.includes(s.id) ? { ...s, [flag]: value } : s,
          ),
          dirty: true,
        });
        return;
      }
      if (flag === 'arrow') {
        const style = { ...state.style, arrow: value };
        set({ style });
        saveDefaults(style);
      }
    },

    pushHistory: (before) => push(before),

    undo: () => {
      flushCoalesced();
      const state = get();
      const previous = state.past[state.past.length - 1];
      if (!previous) return;
      set({
        shapes: previous.shapes,
        markerSeq: previous.markerSeq,
        past: state.past.slice(0, -1),
        future: [{ shapes: state.shapes, markerSeq: state.markerSeq }, ...state.future].slice(0, 100),
        selection: [],
        dirty: true,
      });
    },

    redo: () => {
      flushCoalesced();
      const state = get();
      const next = state.future[0];
      if (!next) return;
      set({
        shapes: next.shapes,
        markerSeq: next.markerSeq,
        past: [...state.past, { shapes: state.shapes, markerSeq: state.markerSeq }].slice(-100),
        future: state.future.slice(1),
        selection: [],
        dirty: true,
      });
    },

    markClean: () => set({ dirty: false }),

    toast: (text, kind = 'info') => {
      toastSeq += 1;
      const id = toastSeq;
      set((state) => ({ toasts: [...state.toasts, { id, kind, text }] }));
      setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, 3600);
    },

    dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  };
});
