import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  makeChannel,
  makeFib,
  makeLine,
  makeMarker,
  makeSmudge,
  makeText,
  makeZone,
} from '../core/factories';
import type { ImageDoc, MarkerShape, Shape, ZoneShape } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';
import { useEditor } from '../editor/store';

function resetStore() {
  useEditor.setState({
    image: null,
    shapes: [],
    selection: [],
    clipboard: [],
    tool: 'select',
    lastColorTool: 'line',
    style: {
      ...DEFAULT_STYLE,
      ratios: [...DEFAULT_STYLE.ratios],
      toolColors: { ...DEFAULT_STYLE.toolColors },
    },
    viewport: { scale: 1, x: 0, y: 0 },
    viewSize: { w: 0, h: 0 },
    cursor: null,
    markerSeq: 0,
    dirty: false,
    exportScale: 1,
    past: [],
    future: [],
    toasts: [],
  });
}

function markers(): MarkerShape[] {
  return useEditor
    .getState()
    .shapes.filter((s): s is MarkerShape => s.type === 'marker')
    .sort((a, b) => a.seq - b.seq);
}

function fakeImage(width = 1000, height = 700): ImageDoc {
  return { bitmap: {} as HTMLCanvasElement, width, height, name: 'test.png', mime: 'image/png' };
}

beforeEach(resetStore);

describe('editor store history', () => {
  it('adds a shape with history and selects it', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    const state = useEditor.getState();
    expect(state.shapes).toHaveLength(1);
    expect(state.selection).toEqual([zone.id]);
    expect(state.dirty).toBe(true);
    expect(state.past).toHaveLength(1);
  });

  it('keeps smudge masks below annotations', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    const smudge = makeSmudge({ x: 2, y: 2 }, { x: 30, y: 30 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().addShape(smudge);
    expect(useEditor.getState().shapes.map((s) => s.type)).toEqual(['smudge', 'zone']);
  });

  it('keeps duplicated smudges below annotations', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    const smudge = makeSmudge({ x: 2, y: 2 }, { x: 30, y: 30 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().addShape(smudge);
    useEditor.getState().duplicateSelection();
    const shapes = useEditor.getState().shapes;
    expect(shapes.filter((s) => s.type === 'smudge')).toHaveLength(2);
    expect(shapes.at(-1)?.type).toBe('zone');
  });

  it('undoes and redoes shape creation', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().undo();
    expect(useEditor.getState().shapes).toHaveLength(0);
    expect(useEditor.getState().future).toHaveLength(1);
    useEditor.getState().redo();
    expect(useEditor.getState().shapes).toHaveLength(1);
  });

  it('deletes a multi-selection and restores it with undo', () => {
    const a = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    const b = makeZone({ x: 20, y: 20 }, { x: 30, y: 30 }, DEFAULT_STYLE);
    useEditor.getState().addShape(a);
    useEditor.getState().addShape(b);
    useEditor.getState().select([a.id, b.id]);
    useEditor.getState().deleteSelection();
    expect(useEditor.getState().shapes).toHaveLength(0);
    useEditor.getState().undo();
    expect(useEditor.getState().shapes).toHaveLength(2);
  });

  it('duplicates the selection with fresh ids and a small offset', () => {
    const zone = makeZone({ x: 10, y: 10 }, { x: 20, y: 20 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().duplicateSelection();
    const shapes = useEditor.getState().shapes;
    expect(shapes).toHaveLength(2);
    expect(shapes[0]?.id).not.toBe(shapes[1]?.id);
    expect(useEditor.getState().selection).toEqual([shapes[1]?.id]);
  });

  it('nudges selected shapes and undoes the move', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().nudge(5, 6);
    const moved = useEditor.getState().shapes[0];
    expect(moved && moved.type === 'zone' ? moved.a : null).toEqual({ x: 5, y: 6 });
    useEditor.getState().undo();
    const original = useEditor.getState().shapes[0];
    expect(original && original.type === 'zone' ? original.a : null).toEqual({ x: 0, y: 0 });
  });

  it('keeps a 0% level in MM ratios', () => {
    // Flush the coalesced history entry so it cannot leak into later tests.
    vi.useFakeTimers();
    const fib = makeFib({ x: 0, y: 0 }, { x: 10, y: 10 }, [0.5], DEFAULT_STYLE);
    useEditor.getState().addShape(fib);
    useEditor.getState().setRatios([0, 0.5, 1]);
    vi.runAllTimers();
    const updated = useEditor.getState().shapes[0];
    expect(updated && updated.type === 'fib' ? updated.ratios : null).toEqual([0, 0.5, 1]);
    vi.useRealTimers();
  });

  it('keeps z-order when reordering', () => {
    const a = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    const b = makeZone({ x: 0, y: 0 }, { x: 20, y: 20 }, DEFAULT_STYLE);
    useEditor.getState().addShape(a);
    useEditor.getState().addShape(b);
    useEditor.getState().select([a.id]);
    useEditor.getState().reorder('up');
    expect(useEditor.getState().shapes.map((s) => s.id)).toEqual([b.id, a.id]);
  });
});

describe('shape clipboard', () => {
  function selectAllTypes(): Shape[] {
    const shapes: Shape[] = [
      makeLine({ x: 10, y: 10 }, { x: 20, y: 20 }, DEFAULT_STYLE),
      makeZone({ x: 30, y: 30 }, { x: 40, y: 40 }, DEFAULT_STYLE),
      makeChannel({ x: 50, y: 50 }, { x: 60, y: 60 }, 10, DEFAULT_STYLE),
      makeMarker({ x: 70, y: 70 }, 1, DEFAULT_STYLE),
      makeFib({ x: 80, y: 80 }, { x: 90, y: 90 }, [0, 0.5, 1], DEFAULT_STYLE),
      makeSmudge({ x: 100, y: 100 }, { x: 120, y: 120 }, DEFAULT_STYLE),
    ];
    for (const shape of shapes) useEditor.getState().addShape(shape);
    useEditor.setState({ markerSeq: 1 });
    useEditor.getState().selectAll();
    return shapes;
  }

  it('copies the selection without touching the history', () => {
    const shapes = selectAllTypes();
    const pastBefore = useEditor.getState().past.length;
    useEditor.getState().copySelection();
    expect(useEditor.getState().clipboard).toHaveLength(shapes.length);
    expect(useEditor.getState().past).toHaveLength(pastBefore);
    // The clipboard holds independent copies, so later edits never leak into it.
    expect(useEditor.getState().clipboard[0]).not.toBe(shapes[0]);
    expect(useEditor.getState().clipboard[0]?.style).not.toBe(shapes[0]?.style);
  });

  it('does nothing when nothing is selected', () => {
    useEditor.getState().copySelection();
    expect(useEditor.getState().clipboard).toEqual([]);
  });

  it('pastes every shape type with fresh ids, offset, marker numbers and smudge ordering', () => {
    useEditor.setState({ image: fakeImage() });
    const shapes = selectAllTypes();
    useEditor.getState().copySelection();
    useEditor.getState().clearSelection();
    useEditor.getState().pasteClipboard();
    const state = useEditor.getState();
    expect(state.shapes).toHaveLength(shapes.length * 2);
    expect(state.selection).toHaveLength(shapes.length);
    const originalIds = new Set(shapes.map((s) => s.id));
    for (const id of state.selection) expect(originalIds.has(id)).toBe(false);
    // Pasted smudge masks stay below annotations.
    expect(state.shapes[0]?.type).toBe('smudge');
    // Pasted markers get the next number.
    expect(markers().map((m) => m.seq)).toEqual([1, 2]);
    expect(state.markerSeq).toBe(2);
    // Pasted zone is offset by 12 * unit (image width 1000 => unit 1).
    const pastedZone = state.shapes.find(
      (s) => s.type === 'zone' && !originalIds.has(s.id),
    ) as ZoneShape | undefined;
    expect(pastedZone?.a).toEqual({ x: 42, y: 42 });
    expect(state.dirty).toBe(true);
    state.undo();
    expect(useEditor.getState().shapes).toHaveLength(shapes.length);
    useEditor.getState().redo();
    expect(useEditor.getState().shapes).toHaveLength(shapes.length * 2);
  });

  it('cascades repeated pastes and resets the offset on a new copy', () => {
    useEditor.setState({ image: fakeImage() });
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().select([zone.id]);
    useEditor.getState().copySelection();
    useEditor.getState().pasteClipboard();
    useEditor.getState().pasteClipboard();
    const zones = useEditor
      .getState()
      .shapes.filter((s): s is ZoneShape => s.type === 'zone')
      .map((z) => z.a.x)
      .sort((a, b) => a - b);
    expect(zones).toEqual([0, 12, 24]);
    useEditor.getState().copySelection();
    useEditor.getState().pasteClipboard();
    const last = useEditor.getState().shapes.at(-1) as ZoneShape;
    expect(last.a.x).toBe(36);
  });

  it('does not paste shapes without an image', () => {
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().select([zone.id]);
    useEditor.getState().copySelection();
    useEditor.getState().pasteClipboard();
    expect(useEditor.getState().shapes).toHaveLength(1);
  });

  it('clears the shape clipboard when a new image is loaded', () => {
    useEditor.setState({ image: fakeImage() });
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().select([zone.id]);
    useEditor.getState().copySelection();
    expect(useEditor.getState().clipboard).toHaveLength(1);
    useEditor.getState().setImage(fakeImage(500, 400));
    expect(useEditor.getState().clipboard).toEqual([]);
    expect(useEditor.getState().shapes).toEqual([]);
  });
});

describe('numbered markers', () => {
  it('increments the sequence on creation', () => {
    useEditor.getState().addMarker({ x: 10, y: 10 });
    useEditor.getState().addMarker({ x: 20, y: 20 });
    expect(useEditor.getState().markerSeq).toBe(2);
    expect(markers().map((m) => m.seq)).toEqual([1, 2]);
  });

  it('keeps gaps after deletion and resets the selected marker to 1', () => {
    useEditor.getState().addMarker({ x: 10, y: 10 });
    useEditor.getState().addMarker({ x: 20, y: 20 });
    const first = markers()[0];
    if (!first) throw new Error('missing marker');
    useEditor.getState().select([first.id]);
    useEditor.getState().deleteSelection();
    expect(markers()).toHaveLength(1);
    expect(markers()[0]?.seq).toBe(2);
    const remaining = markers()[0];
    if (!remaining) throw new Error('missing marker');
    // The Inspector "重置序号为 1" button calls resetMarkerNumbers(id).
    useEditor.getState().resetMarkerNumbers(remaining.id);
    expect(markers()[0]?.seq).toBe(1);
    expect(useEditor.getState().markerSeq).toBe(1);
  });

  it('assigns new numbers when duplicating markers', () => {
    const marker = makeMarker({ x: 1, y: 2 }, 1, DEFAULT_STYLE);
    useEditor.getState().addShape(marker);
    useEditor.setState({ markerSeq: 1 });
    useEditor.getState().select([marker.id]);
    useEditor.getState().duplicateSelection();
    expect(markers().map((m) => m.seq)).toEqual([1, 2]);
  });

  it('resets the selected marker to 1, keeps the other numbers and restarts new numbering at 2', () => {
    const a = makeMarker({ x: 300, y: 50 }, 1, DEFAULT_STYLE);
    const b = makeMarker({ x: 100, y: 200 }, 2, DEFAULT_STYLE);
    const c = makeMarker({ x: 200, y: 100 }, 3, DEFAULT_STYLE);
    const d = makeMarker({ x: 400, y: 100 }, 4, DEFAULT_STYLE);
    for (const m of [a, b, c, d]) useEditor.getState().addShape(m);
    useEditor.setState({ markerSeq: 4 });
    useEditor.getState().select([c.id]);
    // The Inspector "重置序号为 1" button calls resetMarkerNumbers(id).
    useEditor.getState().resetMarkerNumbers(c.id);
    const byId = new Map(markers().map((m) => [m.id, m.seq]));
    expect(byId.get(a.id)).toBe(1); // other existing numbers unchanged
    expect(byId.get(b.id)).toBe(2);
    expect(byId.get(c.id)).toBe(1);
    expect(byId.get(d.id)).toBe(4);
    expect(useEditor.getState().markerSeq).toBe(1);
    expect(useEditor.getState().dirty).toBe(true);
    expect(useEditor.getState().selection).toEqual([c.id]);
    // New markers continue from 2 regardless of the other existing numbers.
    useEditor.getState().addMarker({ x: 500, y: 100 });
    expect(useEditor.getState().shapes.at(-1)).toMatchObject({ type: 'marker', seq: 2 });
    expect(useEditor.getState().markerSeq).toBe(2);
    // The reset and the added marker are separate undoable steps.
    useEditor.getState().undo();
    useEditor.getState().undo();
    const restored = new Map(markers().map((m) => [m.id, m.seq]));
    expect(restored.get(a.id)).toBe(1);
    expect(restored.get(b.id)).toBe(2);
    expect(restored.get(c.id)).toBe(3);
    expect(restored.get(d.id)).toBe(4);
  });

  it('restarts numbering at 2 after reset regardless of the old numbers', () => {
    for (let i = 0; i < 5; i += 1) useEditor.getState().addMarker({ x: 10 + i * 10, y: 10 });
    const second = markers()[1];
    if (!second) throw new Error('missing marker');
    useEditor.getState().resetMarkerNumbers(second.id);
    // Only the selected marker becomes 1; the old 3, 4, 5 stay untouched.
    expect(markers().map((m) => m.seq)).toEqual([1, 1, 3, 4, 5]);
    expect(useEditor.getState().markerSeq).toBe(1);
    useEditor.getState().addMarker({ x: 100, y: 100 });
    expect(useEditor.getState().markerSeq).toBe(2);
    useEditor.getState().addMarker({ x: 120, y: 100 });
    expect(useEditor.getState().markerSeq).toBe(3);
    expect(markers().map((m) => m.seq)).toEqual([1, 1, 2, 3, 3, 4, 5]);
  });

  it('edits a single marker number directly and keeps new markers after it', () => {
    vi.useFakeTimers();
    const marker = makeMarker({ x: 10, y: 10 }, 1, DEFAULT_STYLE);
    useEditor.getState().addShape(marker);
    useEditor.setState({ markerSeq: 1 });
    useEditor.getState().setMarkerNumber(marker.id, 7);
    vi.runAllTimers();
    expect(markers().map((m) => m.seq)).toEqual([7]);
    expect(useEditor.getState().markerSeq).toBe(7);
    expect(useEditor.getState().dirty).toBe(true);
    // The edit is undoable as one coalesced history entry.
    useEditor.getState().undo();
    expect(markers().map((m) => m.seq)).toEqual([1]);
    vi.useRealTimers();
  });

  it('allows duplicate numbers and reset restarts the next number at 2', () => {
    vi.useFakeTimers();
    const a = makeMarker({ x: 100, y: 100 }, 1, DEFAULT_STYLE);
    const b = makeMarker({ x: 200, y: 100 }, 2, DEFAULT_STYLE);
    const c = makeMarker({ x: 300, y: 100 }, 3, DEFAULT_STYLE);
    for (const m of [a, b, c]) useEditor.getState().addShape(m);
    useEditor.setState({ markerSeq: 3 });
    useEditor.getState().setMarkerNumber(b.id, 1);
    vi.runAllTimers();
    const byId = new Map(markers().map((m) => [m.id, m.seq]));
    expect(byId.get(a.id)).toBe(1);
    expect(byId.get(b.id)).toBe(1);
    expect(byId.get(c.id)).toBe(3);
    expect(useEditor.getState().markerSeq).toBe(3);
    useEditor.getState().resetMarkerNumbers(c.id);
    const after = new Map(markers().map((m) => [m.id, m.seq]));
    expect(after.get(a.id)).toBe(1);
    expect(after.get(b.id)).toBe(1);
    expect(after.get(c.id)).toBe(1);
    expect(useEditor.getState().markerSeq).toBe(1);
    vi.useRealTimers();
  });

  it('ignores invalid numbers and non-marker ids when editing', () => {
    const marker = makeMarker({ x: 10, y: 10 }, 3, DEFAULT_STYLE);
    useEditor.getState().addShape(marker);
    useEditor.setState({ markerSeq: 3 });
    useEditor.getState().setMarkerNumber(marker.id, 0);
    useEditor.getState().setMarkerNumber(marker.id, Number.NaN);
    useEditor.getState().setMarkerNumber('missing', 9);
    expect(markers().map((m) => m.seq)).toEqual([3]);
    expect(useEditor.getState().markerSeq).toBe(3);
  });
});

describe('style coalescing', () => {
  it('applies style to the selection and records a single history entry', () => {
    vi.useFakeTimers();
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().setStyle({ color: '#ffffff' });
    useEditor.getState().setStyle({ width: 4 });
    vi.runAllTimers();
    const state = useEditor.getState();
    const shape = state.shapes[0] as Shape;
    expect(shape.style.color).toBe('#ffffff');
    expect(shape.style.width).toBe(4);
    expect(state.past).toHaveLength(2);
    vi.useRealTimers();
  });

  it('updates defaults when nothing is selected', () => {
    useEditor.getState().clearSelection();
    useEditor.getState().setStyle({ color: '#3b82f6' });
    expect(useEditor.getState().style.color).toBe('#3b82f6');
  });

  it('remembers a color for the selected shape type', () => {
    vi.useFakeTimers();
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().setStyle({ color: '#ef4444' });
    const state = useEditor.getState();
    expect(state.shapes[0]?.style.color).toBe('#ef4444');
    expect(state.style.toolColors.zone).toBe('#ef4444');
    // Picking the zone tool should now use the zone color, not the line color.
    useEditor.getState().setTool('zone');
    expect(useEditor.getState().style.color).toBe('#ef4444');
    // Flush the coalesced history entry so it cannot leak into later tests.
    vi.runAllTimers();
    vi.useRealTimers();
  });

  it('keeps colors independent per tool', () => {
    useEditor.getState().setTool('line');
    useEditor.getState().setStyle({ color: '#ef4444' });
    useEditor.getState().setTool('zone');
    expect(useEditor.getState().style.color).toBe('#22c55e');
    useEditor.getState().setStyle({ color: '#3b82f6' });
    useEditor.getState().setTool('line');
    expect(useEditor.getState().style.color).toBe('#ef4444');
    useEditor.getState().setTool('zone');
    expect(useEditor.getState().style.color).toBe('#3b82f6');
  });
});

describe('text notes', () => {
  it('adds a text note, edits it through setText and undo restores the old text', () => {
    vi.useFakeTimers();
    const note = makeText({ x: 10, y: 20 }, 'hello', DEFAULT_STYLE);
    useEditor.getState().addShape(note);
    expect(useEditor.getState().selection).toEqual([note.id]);
    useEditor.getState().setText('changed');
    vi.runAllTimers();
    const updated = useEditor.getState().shapes[0];
    expect(updated && updated.type === 'text' ? updated.text : null).toBe('changed');
    useEditor.getState().undo();
    const restored = useEditor.getState().shapes[0];
    expect(restored && restored.type === 'text' ? restored.text : null).toBe('hello');
    vi.useRealTimers();
  });

  it('only changes selected text notes', () => {
    vi.useFakeTimers();
    const a = makeText({ x: 0, y: 0 }, 'a', DEFAULT_STYLE);
    const b = makeText({ x: 10, y: 10 }, 'b', DEFAULT_STYLE);
    useEditor.getState().addShape(a);
    useEditor.getState().addShape(b);
    useEditor.getState().select([a.id]);
    useEditor.getState().setText('A');
    vi.runAllTimers();
    expect(useEditor.getState().shapes.map((s) => (s.type === 'text' ? s.text : ''))).toEqual(['A', 'b']);
    vi.useRealTimers();
  });

  it('remembers a separate default color for the text tool', () => {
    useEditor.getState().setTool('text');
    useEditor.getState().setStyle({ color: '#f97316' });
    expect(useEditor.getState().style.toolColors.text).toBe('#f97316');
    useEditor.getState().setTool('line');
    expect(useEditor.getState().style.color).toBe('#22c55e');
    useEditor.getState().setTool('text');
    expect(useEditor.getState().style.color).toBe('#f97316');
  });

  it('keeps the text background default separate from zone/channel fills', () => {
    useEditor.getState().setTool('text');
    useEditor.getState().setTextBackground(0.3);
    expect(useEditor.getState().style.textFillOpacity).toBe(0.3);
    expect(useEditor.getState().style.fillOpacity).toBe(DEFAULT_STYLE.fillOpacity);
    useEditor.getState().setTextBackground(9);
    expect(useEditor.getState().style.textFillOpacity).toBe(0.6);
  });

  it('duplicates and copies text notes like any other shape', () => {
    useEditor.setState({ image: fakeImage() });
    const note = makeText({ x: 10, y: 20 }, 'note', DEFAULT_STYLE);
    useEditor.getState().addShape(note);
    useEditor.getState().copySelection();
    useEditor.getState().pasteClipboard();
    const notes = useEditor.getState().shapes.filter((s) => s.type === 'text');
    expect(notes).toHaveLength(2);
    expect(notes.every((s) => s.type === 'text' && s.text === 'note')).toBe(true);
  });
});
