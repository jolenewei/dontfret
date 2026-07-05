import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { AnchoredChord, LyricBlock } from '../../types';

interface Props {
  block: LyricBlock;
  onChange: (block: LyricBlock) => void;
  onDelete: () => void;
  autoFocus?: boolean;
}

// Renders one lyric line with chords anchored above specific characters.
// Chords drag freely but always snap to a character index on release —
// they are never stored as free pixel positions (spec §3, §4).
export function LyricLineBlock({ block, onChange, onDelete, autoFocus }: Props) {
  const lineRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [charWidth, setCharWidth] = useState(8);

  const lastCommittedRef = useRef(block.text);
  const [localText, setLocalText] = useState(block.text);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [dragChordId, setDragChordId] = useState<string | null>(null);
  const [dragCharIndex, setDragCharIndex] = useState(0);
  const [editingChordId, setEditingChordId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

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
    if (editingChordId) return;
    e.preventDefault();
    e.stopPropagation();
    let moved = false;
    setDragChordId(chord.id);
    setDragCharIndex(chord.charIndex);

    function handleMove(ev: PointerEvent) {
      moved = true;
      setDragCharIndex(charIndexFromClientX(ev.clientX));
    }
    function handleUp(ev: PointerEvent) {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setDragChordId(null);
      if (moved) {
        const idx = charIndexFromClientX(ev.clientX);
        onChange({
          ...block,
          chords: block.chords.map((c) => (c.id === chord.id ? { ...c, charIndex: idx } : c)),
        });
      } else {
        setEditingChordId(chord.id);
        setEditingName(chord.name);
      }
    }
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }

  function handleAddChord() {
    const chord: AnchoredChord = { id: uuidv4(), name: 'C', charIndex: 0 };
    onChange({ ...block, chords: [...block.chords, chord] });
    setEditingChordId(chord.id);
    setEditingName('C');
  }

  function commitEdit() {
    if (!editingChordId) return;
    const name = editingName.trim();
    if (!name) {
      onChange({ ...block, chords: block.chords.filter((c) => c.id !== editingChordId) });
    } else {
      onChange({
        ...block,
        chords: block.chords.map((c) => (c.id === editingChordId ? { ...c, name } : c)),
      });
    }
    setEditingChordId(null);
  }

  function removeChord(id: string) {
    onChange({ ...block, chords: block.chords.filter((c) => c.id !== id) });
    setEditingChordId(null);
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
        {block.chords.map((chord) => {
          const isDragging = dragChordId === chord.id;
          const isEditing = editingChordId === chord.id;
          const displayIndex = isDragging ? dragCharIndex : Math.min(chord.charIndex, localText.length);
          return (
            <div
              key={chord.id}
              style={{ left: displayIndex * charWidth }}
              className="absolute top-0"
            >
              {isEditing ? (
                <input
                  autoFocus
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit();
                    if (e.key === 'Escape') setEditingChordId(null);
                    if (e.key === 'Backspace' && editingName === '') removeChord(chord.id);
                  }}
                  className="w-14 rounded bg-panel-2 px-1 font-mono text-xs text-accent outline-none ring-1 ring-accent-dim"
                />
              ) : (
                <button
                  onPointerDown={(e) => handlePillPointerDown(chord, e)}
                  className={`cursor-grab rounded px-1 font-mono text-xs font-semibold text-accent hover:bg-panel-2 active:cursor-grabbing ${isDragging ? 'bg-panel-2' : ''}`}
                >
                  {chord.name}
                </button>
              )}
            </div>
          );
        })}
        <button
          onClick={handleAddChord}
          className="absolute right-0 top-0 hidden text-[11px] text-ink-faint hover:text-accent group-hover:block"
        >
          + chord
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          value={localText}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={(e) => commitTextNow(e.target.value)}
          placeholder="lyric line…"
          className="w-full border-none bg-transparent font-mono text-sm text-ink outline-none placeholder-ink-faint"
        />
        <button
          onClick={onDelete}
          className="hidden shrink-0 text-xs text-ink-faint hover:text-warn group-hover:block"
        >
          remove line
        </button>
      </div>
    </div>
  );
}
