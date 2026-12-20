import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnchoredChord, LyricBlock } from '../../types';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: LyricBlock;
  onChange: (block: LyricBlock) => void;
  onDelete: () => void;
  onAddChord: (index: number, rect: DOMRect) => void;
  onChordClick: (chord: AnchoredChord, rect: DOMRect) => void;
  transposeOffset?: number;
  autoFocus?: boolean;
}

// Renders one lyric line with chords anchored above specific characters.
// Chords drag freely but always snap to a character index on release —
// they are never stored as free pixel positions (spec §3, §4).
export function LyricLineBlock({ block, onChange, onDelete, onChordClick, onAddChord, transposeOffset = 0, autoFocus }: Props) {
  const lineRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [charWidth, setCharWidth] = useState(8);

  const lastCommittedRef = useRef(block.text);
  const [localText, setLocalText] = useState(block.text);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dragged = useRef(false);
  const [dragChordId, setDragChordId] = useState<string | null>(null);
  const [dragCharIndex, setDragCharIndex] = useState(0);
  useLayoutEffect(() => {
    if (measureRef.current) {
      setCharWidth(measureRef.current.getBoundingClientRect().width || 8);
    }
  }, []);

  useEffect(() => {
    if (block.text !== lastCommittedRef.current) {
      setLocalText(block.text);
      lastCommittedRef.current = block.text;
    }
  }, [block.text]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  function commitTextNow(next: string) {
    clearTimeout(debounceRef.current);
    if (lastCommittedRef.current === next) return;
    lastCommittedRef.current = next;
    onChange({ ...block, text: next });
  }

  function handleTextChange(next: string) {
    setLocalText(next);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => commitTextNow(next), 400);
  }

  function charIndexFromClientX(clientX: number): number {
    const rect = lineRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const relX = clientX - rect.left;
    return Math.max(0, Math.min(localText.length, Math.round(relX / charWidth)));
  }

  function handlePillPointerDown(chord: AnchoredChord, e: React.PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
    dragged.current = false;
    const startX = e.clientX;
    setDragChordId(chord.id);
    setDragCharIndex(chord.charIndex);

    function handleMove(ev: PointerEvent) {
      if (!dragged.current && Math.abs(ev.clientX - startX) < 4) return;
      dragged.current = true;
      setDragCharIndex(charIndexFromClientX(ev.clientX));
    }
    function stopDragging() {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', stopDragging);
      setDragChordId(null);
    }
    function handleUp(ev: PointerEvent) {
      stopDragging();
      if (dragged.current) {
        const idx = charIndexFromClientX(ev.clientX);
        onChange({
          ...block,
          chords: block.chords.map((c) => (c.id === chord.id ? { ...c, charIndex: idx } : c)),
        });
      }
    }
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', stopDragging);
  }

  return (
    <div className="group relative mb-3">
      <span
        ref={measureRef}
        className="pointer-events-none absolute -z-10 font-mono text-sm opacity-0"
        aria-hidden
      >
        0
      </span>

      <div ref={lineRef} className="relative h-6">
        {!transposeOffset && (
          <button
            aria-label="add chord above lyric"
            title="click above a word to add a chord"
            className="absolute inset-0 rounded-md text-right text-xs text-ink-faint hover:bg-accent/5 hover:text-accent"
            onClick={e => {
              const index = !e.detail ? inputRef.current?.selectionStart ?? 0
                : e.target !== e.currentTarget ? 0 : charIndexFromClientX(e.clientX);
              const existing = block.chords.find(c => c.charIndex === index);
              const rect = e.currentTarget.getBoundingClientRect();
              const anchor = new DOMRect(rect.left + index * charWidth, rect.top, 1, rect.height);
              if (existing) onChordClick(existing, anchor);
              else onAddChord(index, anchor);
            }}
          >
            {block.chords.length === 0 && <span>+ chord</span>}
          </button>
        )}
        {block.chords.map((chord) => {
          const isDragging = dragChordId === chord.id;
          const displayIndex = isDragging ? dragCharIndex : Math.min(chord.charIndex, localText.length);
          const displayName = transposeOffset ? transposeChordName(chord.name, transposeOffset) : chord.name;
          return (
            <div key={chord.id} style={{ left: displayIndex * charWidth }} className="absolute top-0">
              <button
                onClick={e => { if (!dragged.current || e.detail === 0) onChordClick(chord, e.currentTarget.getBoundingClientRect()); }}
                onPointerDown={(e) => handlePillPointerDown(chord, e)}
                className={`touch-none cursor-grab rounded px-1 font-mono text-xs font-semibold text-accent hover:bg-panel-2 active:cursor-grabbing ${isDragging ? 'bg-panel-2' : ''}`}
              >
                {displayName}
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          value={localText}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={(e) => commitTextNow(e.target.value)}
          placeholder="lyric line…"
          className="w-full rounded-lg border-none bg-transparent font-mono text-sm text-ink outline-none placeholder-ink-faint"
        />
        <button
          onClick={onDelete}
          className="hidden shrink-0 text-xs text-ink-faint hover:text-danger group-hover:block"
        >
          remove line
        </button>
      </div>
    </div>
  );
}
