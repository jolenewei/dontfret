import type { TabBlock, Tuning } from '../../types';

interface Props {
  block: TabBlock;
  tuning: Tuning;
  onChange: (block: TabBlock) => void;
  onDelete: () => void;
}

// lines[] is stored low(6th)→high(1st) like everywhere else in the app,
// but tab notation is conventionally read high string on top — so the
// display order is reversed from storage order (spec §7: labels derive
// from tuning, not hardcoded EADGBE).
export function TabBlockEditor({ block, tuning, onChange, onDelete }: Props) {
  function setLine(stringIndex: number, value: string) {
    onChange({ ...block, lines: block.lines.map((l, i) => (i === stringIndex ? value : l)) });
  }

  const displayOrder = [5, 4, 3, 2, 1, 0];

  return (
    <div className="group relative mb-4 rounded-lg border border-line bg-panel p-3">
      {displayOrder.map((stringIndex) => (
        <div key={stringIndex} className="flex items-center gap-1 font-mono text-sm">
          <span className="w-5 text-ink-faint">{tuning.openNotes[stringIndex]}|</span>
          <input
            value={block.lines[stringIndex] ?? ''}
            onChange={(e) => setLine(stringIndex, e.target.value)}
            placeholder="---0---2---3---"
            className="w-full rounded-lg border-none bg-transparent text-ink outline-none placeholder-ink-faint"
          />
        </div>
      ))}
      <button
        onClick={onDelete}
        className="absolute right-2 top-2 hidden text-xs text-ink-faint hover:text-danger group-hover:block"
      >
        remove
      </button>
    </div>
  );
}
