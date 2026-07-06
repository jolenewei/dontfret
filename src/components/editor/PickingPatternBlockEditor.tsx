import { useState } from 'react';
import type { PickingPattern, PickingPatternBlock, PickingStep } from '../../types';
import { PickingPatternGrid } from './PickingPatternGrid';
import { transposeChordName } from '../../lib/chordEngine/chordName';

interface Props {
  block: PickingPatternBlock;
  patterns: PickingPattern[];
  transposeOffset: number;
  onChange: (block: PickingPatternBlock) => void;
  onDelete: () => void;
  onCreatePattern: (name: string, steps: PickingStep[]) => Promise<PickingPattern>;
  onChordClick: (rect: DOMRect) => void;
}

const NEW_PATTERN = '__new__';

export function PickingPatternBlockEditor({
  block,
  patterns,
  transposeOffset,
  onChange,
  onDelete,
  onCreatePattern,
  onChordClick,
}: Props) {
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftSteps, setDraftSteps] = useState<PickingStep[]>([]);

  const selected = patterns.find((p) => p.id === block.patternId);
  const displayChord = block.overChord && transposeOffset ? transposeChordName(block.overChord, transposeOffset) : block.overChord;

  function handleSelect(value: string) {
    if (value === NEW_PATTERN) {
      setCreating(true);
      setDraftName('');
      setDraftSteps([]);
      return;
    }
    onChange({ ...block, patternId: value });
  }

  async function handleSaveNewPattern() {
    if (!draftName.trim()) return;
    const pattern = await onCreatePattern(draftName.trim(), draftSteps);
    onChange({ ...block, patternId: pattern.id });
    setCreating(false);
  }

  return (
    <div className="group relative mb-4 rounded-lg border border-line bg-panel p-3">
      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs">
        <select
          value={creating ? NEW_PATTERN : (block.patternId || '')}
          onChange={(e) => handleSelect(e.target.value)}
          className="rounded-lg border border-line bg-panel-2 px-2 py-1 text-ink-soft outline-none"
        >
          <option value="" disabled>
            choose a pattern…
          </option>
          {patterns.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value={NEW_PATTERN}>+ new pattern</option>
        </select>

        <span className="text-ink-faint">over</span>
        <input
          value={block.overChord ?? ''}
          onChange={(e) => onChange({ ...block, overChord: e.target.value || null })}
          placeholder="chord (optional)"
          className="w-24 rounded-lg border border-line bg-panel-2 px-2 py-1 font-mono text-ink-soft outline-none"
        />
        {block.overChord && (
          <button
            onClick={(e) => onChordClick(e.currentTarget.getBoundingClientRect())}
            className="rounded px-1 font-mono font-semibold text-accent hover:bg-panel-2"
          >
            {displayChord}
          </button>
        )}
      </div>

      {creating ? (
        <div className="space-y-2">
          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="pattern name (e.g. travis 4/4)"
            className="w-48 rounded-lg border border-line bg-panel-2 px-2 py-1 text-xs text-ink outline-none"
          />
          <PickingPatternGrid steps={draftSteps} onChange={setDraftSteps} />
          <div className="flex gap-2 text-[11px]">
            <button onClick={() => setCreating(false)} className="rounded-full border border-line px-2.5 py-1 text-ink-faint hover:text-ink">
              cancel
            </button>
            <button onClick={handleSaveNewPattern} className="rounded-full bg-accent px-2.5 py-1 font-medium text-white">
              save pattern
            </button>
          </div>
        </div>
      ) : selected ? (
        <PickingPatternGrid steps={selected.steps} />
      ) : (
        <p className="text-xs text-ink-faint">pick a pattern above to see its beat grid.</p>
      )}

      <button
        onClick={onDelete}
        className="absolute right-2 top-2 hidden text-xs text-ink-faint hover:text-danger group-hover:block"
      >
        remove
      </button>
    </div>
  );
}
