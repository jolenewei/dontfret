import { useLayoutEffect, useRef, useState } from 'react';
import type { LyricBlock } from '../../types';
import type { ChordTarget } from '../../types/chordTarget';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: LyricBlock;
  transposeOffset: number;
  fontSize: number;
  onChordClick: (target: ChordTarget, rect: DOMRect) => void;
}

// Read-only rendering of a lyric line for Play mode — no drag handles,
// no edit chrome, just big text and clickable chords (spec §9).
export function PlayLyricLine({ block, transposeOffset, fontSize, onChordClick }: Props) {
  const lineRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [charWidth, setCharWidth] = useState(fontSize * 0.6);

  useLayoutEffect(() => {
    if (measureRef.current) {
      setCharWidth(measureRef.current.getBoundingClientRect().width || fontSize * 0.6);
    }
  }, [fontSize]);

  return (
    <div className="relative mb-1" style={{ marginBottom: fontSize * 0.15 }}>
      <span
        ref={measureRef}
        className="pointer-events-none absolute -z-10 font-mono opacity-0"
        style={{ fontSize }}
        aria-hidden
      >
        0
      </span>

      <div ref={lineRef} className="relative" style={{ height: fontSize * 1.1 }}>
        {block.chords.map((chord) => {
          const displayName = transposeOffset ? transposeChordName(chord.name, transposeOffset) : chord.name;
          return (
            <button
              key={chord.id}
              style={{ left: Math.min(chord.charIndex, block.text.length) * charWidth, fontSize: fontSize * 0.75 }}
              onClick={(e) => onChordClick({ kind: 'lyric', blockId: block.id, chordId: chord.id }, e.currentTarget.getBoundingClientRect())}
              className="absolute top-0 rounded px-1 font-mono font-semibold text-accent hover:bg-panel-2"
            >
              {displayName}
            </button>
          );
        })}
      </div>

      <p className="font-mono text-ink" style={{ fontSize }}>
        {block.text || ' '}
      </p>
    </div>
  );
}
