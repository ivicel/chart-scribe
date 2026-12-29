import { useEffect, useRef, useState } from 'react';
import { draftToShape, finalizeDraft } from '../core/draft';
import { makeText } from '../core/factories';
import { hitHandle, hitTest, shapesInRect } from '../core/hit';
import { angleSnap, clamp, rectFromPoints, squareCorner } from '../core/math';
import {
  drawImage,
  drawImageBorder,
  drawMarquee,
  drawPreviewShape,
  drawScene,
  drawSelection,
} from '../core/render';
import { moveShapeHandle, translateShape } from '../core/shapes';
import type { Draft, Point, Shape, ShapeEnv, Viewport } from '../core/types';
import { panBy, screenToDoc } from '../core/viewport';
import { useEditor, type Snapshot } from '../editor/store';
import { TextNoteEditor, type TextNoteDraft } from './TextNoteEditor';

type Interaction =
  | { kind: 'none' }
  | { kind: 'pan'; startScreen: Point; startVp: Viewport }
  | { kind: 'create'; start: Point; moved: boolean }
  | { kind: 'hline'; moved: boolean }
  | { kind: 'move'; start: Point; before: Snapshot; startShapes: Shape[]; ids: string[]; moved: boolean }
  | {
      kind: 'resize';
      start: Point;
      before: Snapshot;
      startShapes: Shape[];
      shapeId: string;
      handleId: string;
      moved: boolean;
    }
  | { kind: 'marquee'; start: Point; current: Point; additive: boolean };

function isEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function snapshotOf(state: { shapes: Shape[]; markerSeq: number }): Snapshot {
  return { shapes: state.shapes, markerSeq: state.markerSeq };
}

function cursorForTool(tool: string): string {
  if (tool === 'select') return 'default';
  if (tool === 'marker') return 'pointer';
  if (tool === 'text') return 'text';
  return 'crosshair';
}

export function CanvasStage() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const fgRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ w: 1, h: 1 });
  const interactionRef = useRef<Interaction>({ kind: 'none' });
  const draftRef = useRef<Draft | null>(null);
  const spaceRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const requestRef = useRef<(() => void) | null>(null);
  /** Inline text editor. Kept in a ref as well so the canvas handlers (bound once) see it. */
  const [textDraft, setTextDraft] = useState<TextNoteDraft | null>(null);
  const textDraftRef = useRef<TextNoteDraft | null>(null);
  const textCommitRef = useRef<(() => void) | null>(null);
  const textEscapeRef = useRef<(() => void) | null>(null);

  const image = useEditor((s) => s.image);
  const tool = useEditor((s) => s.tool);
  const viewport = useEditor((s) => s.viewport);
  const style = useEditor((s) => s.style);
  const shapes = useEditor((s) => s.shapes);

  useEffect(() => {
    interactionRef.current = { kind: 'none' };
    draftRef.current = null;
    if (fgRef.current) fgRef.current.style.cursor = cursorForTool(tool);
    requestRef.current?.();
  }, [tool]);

  useEffect(() => {
    // A newly loaded image discards any half-finished inline note.
    if (textDraftRef.current) {
      textDraftRef.current = null;
      setTextDraft(null);
    }
  }, [image]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const bg = bgRef.current;
    const fg = fgRef.current;
    if (!wrap || !bg || !fg) return;

    let raf: number | null = null;

    const envOf = (): ShapeEnv | null => {
      const state = useEditor.getState();
      if (!state.image) return null;
      return {
        unit: state.image.width / 1000,
        scale: state.viewport.scale,
        width: state.image.width,
        height: state.image.height,
      };
    };

    const draw = () => {
      const state = useEditor.getState();
      const dpr = window.devicePixelRatio || 1;
      const cssW = Math.max(1, sizeRef.current.w);
      const cssH = Math.max(1, sizeRef.current.h);
      const pxW = Math.max(1, Math.round(cssW * dpr));
      const pxH = Math.max(1, Math.round(cssH * dpr));

      if (bg.width !== pxW || bg.height !== pxH) {
        bg.width = pxW;
        bg.height = pxH;
      }
      if (fg.width !== pxW || fg.height !== pxH) {
        fg.width = pxW;
        fg.height = pxH;
      }

      const bctx = bg.getContext('2d');
      if (!bctx) return;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.fillStyle = '#0a0d13';
      bctx.fillRect(0, 0, cssW, cssH);

      const ctx = fg.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (!state.image) return;
      const imageDoc = state.image;
      const env: ShapeEnv = {
        unit: imageDoc.width / 1000,
        scale: state.viewport.scale,
        width: imageDoc.width,
        height: imageDoc.height,
      };

      drawImage(bctx, imageDoc, env, state.viewport);
      drawImageBorder(bctx, { x: 0, y: 0, w: imageDoc.width, h: imageDoc.height }, state.viewport);

      ctx.save();
      ctx.translate(state.viewport.x, state.viewport.y);
      ctx.scale(state.viewport.scale, state.viewport.scale);
      // While a note is being edited inline, the textarea replaces its drawing.
      const editing = textDraftRef.current;
      const visibleShapes = editing?.id
        ? state.shapes.filter((shape) => shape.id !== editing.id)
        : state.shapes;
      drawScene(ctx, visibleShapes, env);
      const draft = draftRef.current;
      if (draft) {
        const preview = draftToShape(draft, state.style, env);
        if (preview) drawPreviewShape(ctx, preview, env);
      }
      ctx.restore();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSelection(ctx, visibleShapes, state.selection, env, state.viewport);
      if (interactionRef.current.kind === 'marquee') {
        drawMarquee(ctx, interactionRef.current.start, interactionRef.current.current, state.viewport);
      }
    };

    const requestRender = () => {
      if (raf !== null) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        draw();
      });
    };
    requestRef.current = requestRender;

    const toScreen = (e: { clientX: number; clientY: number }): Point => {
      const rect = fg.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const toDoc = (screen: Point): Point => screenToDoc(useEditor.getState().viewport, screen);

    const updateCursor = (doc: Point) => {
      const state = useEditor.getState();
      const env = envOf();
      let cursor = cursorForTool(state.tool);
      if (spaceRef.current) cursor = 'grab';
      const interaction = interactionRef.current;
      if (interaction.kind === 'pan') {
        cursor = 'grabbing';
      } else if (state.tool === 'select' && env) {
        const selected =
          state.selection.length === 1
            ? state.shapes.find((s) => s.id === state.selection[0])
            : undefined;
        const handle = selected ? hitHandle(selected, doc, env, 9 / state.viewport.scale) : null;
        if (handle) {
          // Handles of a selected shape always show the hand cursor.
          cursor = 'pointer';
        } else if (hitTest(state.shapes, doc, env, 6 / state.viewport.scale)) {
          cursor = 'grab';
        }
      }
      if (fg.style.cursor !== cursor) fg.style.cursor = cursor;
    };

    const resetCursor = () => {
      const state = useEditor.getState();
      fg.style.cursor = spaceRef.current ? 'grab' : cursorForTool(state.tool);
    };

    const commitDraftShape = () => {
      const draft = draftRef.current;
      if (!draft) return;
      const state = useEditor.getState();
      const env = envOf();
      if (!env) return;
      const shape = finalizeDraft(draft, state.style, env, 2 / state.viewport.scale);
      draftRef.current = null;
      if (shape) {
        state.addShape(shape);
      }
      requestRender();
    };

    const commitTextDraft = () => {
      const current = textDraftRef.current;
      if (!current) return;
      textDraftRef.current = null;
      setTextDraft(null);
      const state = useEditor.getState();
      const value = current.value.replace(/\s+$/, '');
      requestRender();

      if (current.id) {
        const existing = state.shapes.find((shape) => shape.id === current.id);
        if (!existing || existing.type !== 'text') return;
        if (value === existing.text) return;
        state.select([current.id]);
        // Clearing the field by accident never deletes the note; use Delete for that.
        if (value.trim()) state.setText(value);
        return;
      }

      if (!value.trim() || !state.image) return;
      state.addShape(
        makeText(current.at, value, { ...state.style, fillOpacity: state.style.textFillOpacity }),
      );
    };

    const escapeTextDraft = () => {
      // Esc ends editing but keeps what was typed, then returns to the select tool.
      commitTextDraft();
      useEditor.getState().setTool('select');
    };

    textCommitRef.current = commitTextDraft;
    textEscapeRef.current = escapeTextDraft;

    const finishDraft = (): boolean => {
      const draft = draftRef.current;
      if (!draft) return false;
      if (draft.tool === 'channel' && draft.points.length < 2) return false;
      commitDraftShape();
      return true;
    };

    const cancelInteraction = () => {
      const interaction = interactionRef.current;
      if (interaction.kind === 'move' || interaction.kind === 'resize') {
        if (interaction.moved) {
          useEditor.getState().setShapes(interaction.before.shapes);
        }
      }
      interactionRef.current = { kind: 'none' };
      draftRef.current = null;
      if (pointerIdRef.current !== null) {
        try {
          fg.releasePointerCapture(pointerIdRef.current);
        } catch {
          // ignore
        }
        pointerIdRef.current = null;
      }
      resetCursor();
      requestRender();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return;
      const state = useEditor.getState();
      const env = envOf();
      if (!env) return;
      const screen = toScreen(e);
      const doc = toDoc(screen);

      // A click outside an open note commits it and is consumed by that action.
      if (textDraftRef.current) {
        e.preventDefault();
        commitTextDraft();
        return;
      }

      fg.setPointerCapture(e.pointerId);
      pointerIdRef.current = e.pointerId;

      if (spaceRef.current || e.button === 1) {
        interactionRef.current = { kind: 'pan', startScreen: screen, startVp: state.viewport };
        fg.style.cursor = 'grabbing';
        e.preventDefault();
        return;
      }
      if (e.button !== 0) return;
      e.preventDefault();

      if (state.tool === 'text') {
        const margin = 8 * (state.image?.width ?? 1000) / 1000;
        const draft: TextNoteDraft = {
          id: null,
          at: {
            x: clamp(doc.x, 0, Math.max(0, env.width - margin)),
            y: clamp(doc.y, 0, Math.max(0, env.height - margin)),
          },
          value: '',
        };
        textDraftRef.current = draft;
        setTextDraft(draft);
        return;
      }

      if (state.tool === 'select') {
        const selected =
          state.selection.length === 1
            ? state.shapes.find((s) => s.id === state.selection[0])
            : undefined;
        const handle = selected ? hitHandle(selected, doc, env, 9 / state.viewport.scale) : null;
        if (handle && selected) {
          interactionRef.current = {
            kind: 'resize',
            start: doc,
            before: snapshotOf(state),
            startShapes: state.shapes,
            shapeId: selected.id,
            handleId: handle.id,
            moved: false,
          };
          return;
        }

        const hit = hitTest(state.shapes, doc, env, 6 / state.viewport.scale);
        if (hit) {
          if (e.shiftKey) {
            state.toggleSelect(hit.id);
            return;
          }
          const ids = state.selection.includes(hit.id) ? state.selection : [hit.id];
          if (!state.selection.includes(hit.id)) state.select([hit.id]);
          interactionRef.current = {
            kind: 'move',
            start: doc,
            before: snapshotOf(state),
            startShapes: state.shapes,
            ids,
            moved: false,
          };
          return;
        }

        if (!e.shiftKey) state.clearSelection();
        interactionRef.current = { kind: 'marquee', start: doc, current: doc, additive: e.shiftKey };
        return;
      }

      if (state.tool === 'marker') {
        state.addMarker(doc);
        return;
      }

      if (state.tool === 'hline') {
        draftRef.current = { tool: 'hline', y: doc.y };
        interactionRef.current = { kind: 'hline', moved: false };
        requestRender();
        return;
      }

      if (state.tool === 'line' || state.tool === 'zone' || state.tool === 'fib' || state.tool === 'smudge') {
        const draft = draftRef.current;
        if (draft && (draft.tool === 'line' || draft.tool === 'zone' || draft.tool === 'fib' || draft.tool === 'smudge')) {
          const current =
            draft.tool === 'line' && e.shiftKey
              ? angleSnap(draft.start, doc)
              : (draft.tool === 'zone' || draft.tool === 'smudge') && e.shiftKey
                ? squareCorner(draft.start, doc)
                : doc;
          draftRef.current = { ...draft, current };
          commitDraftShape();
          interactionRef.current = { kind: 'none' };
          requestRender();
          return;
        }

        if (state.tool === 'line') {
          draftRef.current = { tool: 'line', start: doc, current: doc };
        } else if (state.tool === 'zone') {
          draftRef.current = { tool: 'zone', start: doc, current: doc };
        } else if (state.tool === 'smudge') {
          draftRef.current = { tool: 'smudge', start: doc, current: doc };
        } else {
          draftRef.current = { tool: 'fib', start: doc, current: doc };
        }
        interactionRef.current = { kind: 'create', start: doc, moved: false };
        requestRender();
        return;
      }

      if (state.tool === 'channel') {
        const draft = draftRef.current;
        if (draft && draft.tool === 'channel') {
          const points = [...draft.points, doc];
          draftRef.current = { tool: 'channel', points, current: doc };
          if (points.length >= 3) commitDraftShape();
        } else {
          draftRef.current = { tool: 'channel', points: [doc], current: doc };
        }
        requestRender();
        return;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const state = useEditor.getState();
      const env = envOf();
      if (!env) return;
      const screen = toScreen(e);
      const doc = toDoc(screen);
      state.setCursor(doc);
      const interaction = interactionRef.current;

      switch (interaction.kind) {
        case 'pan': {
          state.setViewport(
            panBy(interaction.startVp, screen.x - interaction.startScreen.x, screen.y - interaction.startScreen.y),
          );
          break;
        }
        case 'create': {
          const draft = draftRef.current;
          if (draft && draft.tool === 'line') {
            draftRef.current = { ...draft, current: e.shiftKey ? angleSnap(interaction.start, doc) : doc };
          } else if (draft && (draft.tool === 'zone' || draft.tool === 'smudge')) {
            draftRef.current = { ...draft, current: e.shiftKey ? squareCorner(interaction.start, doc) : doc };
          } else if (draft && draft.tool === 'fib') {
            draftRef.current = { ...draft, current: doc };
          }
          if (
            !interaction.moved &&
            Math.hypot(doc.x - interaction.start.x, doc.y - interaction.start.y) * state.viewport.scale > 2
          ) {
            interaction.moved = true;
          }
          break;
        }
        case 'hline': {
          const draft = draftRef.current;
          if (draft && draft.tool === 'hline') {
            draftRef.current = { ...draft, y: doc.y };
          }
          interaction.moved = true;
          break;
        }
        case 'move': {
          const dx = doc.x - interaction.start.x;
          const dy = doc.y - interaction.start.y;
          if (!interaction.moved && Math.hypot(dx, dy) * state.viewport.scale < 2) break;
          interaction.moved = true;
          state.setShapes(
            interaction.startShapes.map((shape) =>
              interaction.ids.includes(shape.id) ? translateShape(shape, dx, dy) : shape,
            ),
          );
          break;
        }
        case 'resize': {
          const base = interaction.startShapes.find((s) => s.id === interaction.shapeId);
          if (!base) break;
          interaction.moved = true;
          const next = moveShapeHandle(base, interaction.handleId, doc, e.shiftKey);
          state.setShapes(
            interaction.startShapes.map((s) => (s.id === interaction.shapeId ? next : s)),
          );
          break;
        }
        case 'marquee': {
          interaction.current = doc;
          break;
        }
        case 'none': {
          const draft = draftRef.current;
          if (draft && draft.tool === 'line') {
            draftRef.current = { ...draft, current: e.shiftKey ? angleSnap(draft.start, doc) : doc };
          } else if (draft && (draft.tool === 'zone' || draft.tool === 'smudge')) {
            draftRef.current = { ...draft, current: e.shiftKey ? squareCorner(draft.start, doc) : doc };
          } else if (draft && (draft.tool === 'channel' || draft.tool === 'fib')) {
            draftRef.current = { ...draft, current: doc };
          }
          break;
        }
      }

      updateCursor(doc);
      requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      const state = useEditor.getState();
      const interaction = interactionRef.current;

      if (interaction.kind === 'create') {
        if (interaction.moved) commitDraftShape();
        interactionRef.current = { kind: 'none' };
      } else if (interaction.kind === 'hline') {
        commitDraftShape();
        interactionRef.current = { kind: 'none' };
      } else if (interaction.kind === 'move' || interaction.kind === 'resize') {
        if (interaction.moved) state.pushHistory(interaction.before);
        interactionRef.current = { kind: 'none' };
      } else if (interaction.kind === 'marquee') {
        const env = envOf();
        if (env) {
          const rect = rectFromPoints(interaction.start, interaction.current);
          const ids = shapesInRect(state.shapes, rect, env);
          if (interaction.additive) {
            state.select(Array.from(new Set([...state.selection, ...ids])));
          } else {
            state.select(ids);
          }
        }
        interactionRef.current = { kind: 'none' };
      } else if (interaction.kind === 'pan') {
        interactionRef.current = { kind: 'none' };
      }

      if (pointerIdRef.current !== null) {
        try {
          fg.releasePointerCapture(pointerIdRef.current);
        } catch {
          // ignore
        }
        pointerIdRef.current = null;
      }
      resetCursor();
      updateCursor(toDoc(toScreen(e)));
      requestRender();
    };

    const onPointerLeave = () => {
      if (interactionRef.current.kind === 'none') {
        useEditor.getState().setCursor(null);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const state = useEditor.getState();
      if (!state.image) return;
      const screen = toScreen(e);
      if (e.shiftKey) {
        state.setViewport(panBy(state.viewport, -e.deltaY, 0));
      } else {
        const factor = Math.exp(-e.deltaY * 0.0018);
        state.zoomAt(factor, screen);
      }
      requestRender();
    };

    const onContextMenu = (e: MouseEvent) => {
      // Secondary click cancels the current draft and returns to the select tool.
      e.preventDefault();
      cancelInteraction();
      useEditor.getState().setTool('select');
    };

    const onDoubleClick = (e: MouseEvent) => {
      const state = useEditor.getState();
      const env = envOf();
      if (!env || state.tool !== 'select' || textDraftRef.current) return;
      const doc = toDoc(toScreen(e));
      const hit = hitTest(state.shapes, doc, env, 6 / state.viewport.scale);
      if (!hit || hit.type !== 'text') return;
      state.select([hit.id]);
      const draft: TextNoteDraft = { id: hit.id, at: hit.at, value: hit.text };
      textDraftRef.current = draft;
      setTextDraft(draft);
      requestRender();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      if (e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'A') {
          spaceRef.current = true;
          e.preventDefault();
        }
        return;
      }
      if (e.key === 'Escape') {
        const interaction = interactionRef.current;
        if (draftRef.current || interaction.kind !== 'none') {
          e.preventDefault();
          e.stopPropagation();
          cancelInteraction();
        }
        // Esc always returns to the select tool; when nothing was in progress the
        // shortcut handler still clears the selection.
        useEditor.getState().setTool('select');
        return;
      }
      if (e.key === 'Enter') {
        if (finishDraft()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') spaceRef.current = false;
    };

    const onBlur = () => {
      spaceRef.current = false;
    };

    const applySize = () => {
      const rect = wrap.getBoundingClientRect();
      sizeRef.current = { w: Math.max(1, rect.width), h: Math.max(1, rect.height) };
      useEditor.getState().setViewSize(sizeRef.current);
      requestRender();
    };

    const resizeObserver = new ResizeObserver(applySize);
    resizeObserver.observe(wrap);
    applySize();

    const unsubscribe = useEditor.subscribe((state, prev) => {
      if (
        state.shapes !== prev.shapes ||
        state.selection !== prev.selection ||
        state.viewport !== prev.viewport ||
        state.image !== prev.image ||
        state.style !== prev.style
      ) {
        requestRender();
      }
    });

    fg.addEventListener('pointerdown', onPointerDown);
    fg.addEventListener('pointermove', onPointerMove);
    fg.addEventListener('pointerup', onPointerUp);
    fg.addEventListener('pointercancel', onPointerUp);
    fg.addEventListener('pointerleave', onPointerLeave);
    fg.addEventListener('wheel', onWheel, { passive: false });
    fg.addEventListener('contextmenu', onContextMenu);
    fg.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);

    requestRender();

    return () => {
      resizeObserver.disconnect();
      unsubscribe();
      fg.removeEventListener('pointerdown', onPointerDown);
      fg.removeEventListener('pointermove', onPointerMove);
      fg.removeEventListener('pointerup', onPointerUp);
      fg.removeEventListener('pointercancel', onPointerUp);
      fg.removeEventListener('pointerleave', onPointerLeave);
      fg.removeEventListener('wheel', onWheel);
      fg.removeEventListener('contextmenu', onContextMenu);
      fg.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      if (raf !== null) cancelAnimationFrame(raf);
      requestRef.current = null;
    };
  }, []);

  if (!image) return null;

  const editingShape = textDraft?.id ? shapes.find((shape) => shape.id === textDraft.id) : undefined;
  const editorFontSize = editingShape?.style.fontSize ?? style.fontSize;
  const editorColor = editingShape?.style.color ?? style.color;

  return (
    <div className="stage" ref={wrapRef}>
      <canvas ref={bgRef} className="stage-canvas" />
      <canvas ref={fgRef} className="stage-canvas stage-canvas-fg" />
      {textDraft && (
        <TextNoteEditor
          draft={textDraft}
          viewport={viewport}
          fontPx={Math.max(8, editorFontSize * (image.width / 1000))}
          color={editorColor}
          onChange={(value) => {
            const current = textDraftRef.current;
            if (!current) return;
            const next = { ...current, value };
            textDraftRef.current = next;
            setTextDraft(next);
          }}
          onCommit={() => textCommitRef.current?.()}
          onEscape={() => textEscapeRef.current?.()}
        />
      )}
    </div>
  );
}
