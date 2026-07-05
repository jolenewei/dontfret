import type { ChordBarsBlock } from '../../types';
import type { ChordTarget } from '../../types/chordTarget';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: ChordBarsBlock;
  transposeOffset: number;
  fontSize: number;
  onChordClick: (target: ChordTarget, rect: DOMRect) => void;
}

export function PlayChordBars({ block, transposeOffset, fontSize, onChordClick }: Props) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {block.bars.map((bar, barIndex) => (
        <div key={barIndex} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5">
          {bar.chords.map((chord, chordIndex) => {
            const displayName = transposeOffset ? transposeChordName(chord, transposeOffset) : chord;
            return (
              <button
                key={chordIndex}
                style={{ fontSize: fontSize * 0.8 }}
                onClick={(e) =>
                  onChordClick({ kind: 'bar', blockId: block.id, barIndex, chordIndex }, e.currentTarget.getBoundingClientRect())
                }
                className="rounded px-1 font-mono font-semibold text-accent hover:bg-panel-2"
              >
                {displayName}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
