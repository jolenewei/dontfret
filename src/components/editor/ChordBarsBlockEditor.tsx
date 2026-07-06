import { useEffect, useRef, useState } from 'react';
import type { ChordBarsBlock } from '../../types';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: ChordBarsBlock;
  transposeOffset: number;
  onChange: (block: ChordBarsBlock) => void;
  onDelete: () => void;
  onChordClick: (barIndex: number, chordIndex: number, rect: DOMRect) => void;
}

// Chords placed on a bare timeline with no lyrics to anchor to — the
// same semantic chord objects as lyric anchors, just addressed by
// (barIndex, chordIndex) instead of an id (spec §4).
export function ChordBarsBlockEditor({ block, transposeOffset, onChange, onDelete, onChordClick }: Props) {
  const chipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pending, setPending] = useState<{ bar: number; chord: number } | null>(null);

  useEffect(() => {
    if (!pending) return;
    const key = `${pending.bar}-${pending.chord}`;
    const el = chipRefs.current[key];
    if (el) {
      onChordClick(pending.bar, pending.chord, el.getBoundingClientRect());
      setPending(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, block.bars]);

  function addBar() {
    onChange({ ...block, bars: [...block.bars, { chords: [] }] });
  }

  function removeBar(barIndex: number) {
    onChange({ ...block, bars: block.bars.filter((_, i) => i !== barIndex) });
  }

  function addChord(barIndex: number) {
    const bars = block.bars.map((bar, i) => (i === barIndex ? { chords: [...bar.chords, 'C'] } : bar));
    onChange({ ...block, bars });
    setPending({ bar: barIndex, chord: bars[barIndex].chords.length - 1 });
  }

  return (
    <div className="group relative mb-4 flex flex-wrap items-start gap-2">
      {block.bars.map((bar, barIndex) => (
        <div key={barIndex} className="group/bar relative flex min-h-10 min-w-16 items-center gap-1 rounded-lg border border-line bg-panel px-2 py-1.5">
          {bar.chords.map((chord, chordIndex) => {
            const displayName = transposeOffset ? transposeChordName(chord, transposeOffset) : chord;
            return (
              <button
                key={chordIndex}
                ref={(el) => {
                  chipRefs.current[`${barIndex}-${chordIndex}`] = el;
                }}
                onClick={(e) => onChordClick(barIndex, chordIndex, e.currentTarget.getBoundingClientRect())}
                className="rounded px-1 font-mono text-xs font-semibold text-accent hover:bg-panel-2"
              >
                {displayName}
              </button>
            );
          })}
          <button onClick={() => addChord(barIndex)} className="text-[11px] text-ink-faint hover:text-accent">
            +
          </button>
          <button
            onClick={() => removeBar(barIndex)}
            className="absolute -right-1.5 -top-1.5 hidden h-4 w-4 rounded-full bg-panel-2 text-[10px] text-ink-faint hover:text-danger group-hover/bar:block"
          >
            ×
          </button>
        </div>
      ))}
      <button onClick={addBar} className="self-center text-xs text-ink-faint hover:text-accent">
        + bar
      </button>
      <button
        onClick={onDelete}
        className="absolute -top-4 right-0 hidden text-xs text-ink-faint hover:text-danger group-hover:block"
      >
        remove
      </button>
    </div>
  );
}
