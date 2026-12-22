import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFib, makeMarker, makeSmudge, makeZone } from '../core/factories';
import type { MarkerShape, Shape } from '../core/types';
import { DEFAULT_STYLE } from '../editor/defaults';
import { useEditor } from '../editor/store';

function resetStore() {
  useEditor.setState({
    image: null,
    shapes: [],
    selection: [],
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
    const fib = makeFib({ x: 0, y: 0 }, { x: 10, y: 10 }, [0.5], DEFAULT_STYLE);
    useEditor.getState().addShape(fib);
    useEditor.getState().setRatios([0, 0.5, 1]);
    const updated = useEditor.getState().shapes[0];
    expect(updated && updated.type === 'fib' ? updated.ratios : null).toEqual([0, 0.5, 1]);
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

describe('numbered markers', () => {
  it('increments the sequence on creation', () => {
    useEditor.getState().addMarker({ x: 10, y: 10 });
    useEditor.getState().addMarker({ x: 20, y: 20 });
    expect(useEditor.getState().markerSeq).toBe(2);
    expect(markers().map((m) => m.seq)).toEqual([1, 2]);
  });

  it('keeps gaps after deletion and renumbers on demand', () => {
    useEditor.getState().addMarker({ x: 10, y: 10 });
    useEditor.getState().addMarker({ x: 20, y: 20 });
    const first = markers()[0];
    if (!first) throw new Error('missing marker');
    useEditor.getState().select([first.id]);
    useEditor.getState().deleteSelection();
    expect(markers()).toHaveLength(1);
    expect(markers()[0]?.seq).toBe(2);
    useEditor.getState().renumberMarkers();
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
    const zone = makeZone({ x: 0, y: 0 }, { x: 10, y: 10 }, DEFAULT_STYLE);
    useEditor.getState().addShape(zone);
    useEditor.getState().setStyle({ color: '#ef4444' });
    const state = useEditor.getState();
    expect(state.shapes[0]?.style.color).toBe('#ef4444');
    expect(state.style.toolColors.zone).toBe('#ef4444');
    // Picking the zone tool should now use the zone color, not the line color.
    useEditor.getState().setTool('zone');
    expect(useEditor.getState().style.color).toBe('#ef4444');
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
