import type { PickingPattern, PickingPatternBlock } from '../../types';
import type { ChordTarget } from '../../types/chordTarget';
import { PickingPatternGrid } from '../editor/PickingPatternGrid';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: PickingPatternBlock;
  patterns: PickingPattern[];
  transposeOffset: number;
  fontSize: number;
  onChordClick: (target: ChordTarget, rect: DOMRect) => void;
}

export function PlayPickingPattern({ block, patterns, transposeOffset, fontSize, onChordClick }: Props) {
  const pattern = patterns.find((p) => p.id === block.patternId);
  const displayChord = block.overChord && transposeOffset ? transposeChordName(block.overChord, transposeOffset) : block.overChord;

  return (
    <div className="mb-4 rounded-lg border border-line px-3 py-2">
      <div className="mb-2 flex items-center gap-2" style={{ fontSize: fontSize * 0.7 }}>
        <span className="text-ink-soft">{pattern?.name ?? 'picking pattern'}</span>
        {block.overChord && (
          <button
            onClick={(e) => onChordClick({ kind: 'picking', blockId: block.id }, e.currentTarget.getBoundingClientRect())}
            className="rounded px-1 font-mono font-semibold text-accent hover:bg-panel-2"
          >
            {displayChord}
          </button>
        )}
      </div>
      {pattern && <PickingPatternGrid steps={pattern.steps} />}
    </div>
  );
}
