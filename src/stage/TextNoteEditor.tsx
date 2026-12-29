import { useEffect, useRef } from 'react';
import { FONT_FAMILY } from '../core/shapes/common';
import { TEXT_FONT_WEIGHT, textWidth } from '../core/shapes/text';
import type { Point, Viewport } from '../core/types';

export interface TextNoteDraft {
  /** Existing text shape being edited, or null while creating a new note. */
  id: string | null;
  /** Top-left anchor of the note in document px. */
  at: Point;
  value: string;
}

export interface TextNoteEditorProps {
  draft: TextNoteDraft;
  viewport: Viewport;
  /** font size in document px */
  fontPx: number;
  color: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  /** Escape: finish editing, keep the typed text and leave the text tool. */
  onEscape: () => void;
}

/**
 * An HTML textarea sitting exactly where the canvas text will be drawn.
 * Enter commits (Shift+Enter adds a line), Escape also commits and ends
 * editing, blur commits. Nothing the user typed is ever thrown away.
 */
export function TextNoteEditor({
  draft,
  viewport,
  fontPx,
  color,
  onChange,
  onCommit,
  onEscape,
}: TextNoteEditorProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    if (draft.id) el.select();
    resize(el);
    // Only on mount: focusing later edits would steal the caret mid-typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    resize(ref.current);
  }, [draft.value]);

  const longest = draft.value
    .split(/\r?\n/)
    .reduce((widest, line) => (line.length > widest.length ? line : widest), '');
  const width = Math.max(140, Math.min(680, textWidth(longest, fontPx) * viewport.scale + 26));

  return (
    <textarea
      ref={ref}
      className="text-note-editor"
      aria-label="文字备注"
      spellCheck={false}
      value={draft.value}
      placeholder="输入文字备注…"
      style={{
        left: viewport.x + draft.at.x * viewport.scale,
        top: viewport.y + draft.at.y * viewport.scale,
        width,
        fontSize: Math.max(11, fontPx * viewport.scale),
        lineHeight: 1.35,
        fontWeight: TEXT_FONT_WEIGHT,
        fontFamily: FONT_FAMILY,
        color,
      }}
      onChange={(event) => {
        onChange(event.target.value);
        resize(event.currentTarget);
      }}
      onBlur={onCommit}
      onKeyDown={(event) => {
        // Never steal the Enter that confirms an IME candidate.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onEscape();
        } else if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          event.stopPropagation();
          onCommit();
        }
      }}
    />
  );
}
