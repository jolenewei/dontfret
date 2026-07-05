import type { TabBlock, Tuning } from '../../types';

interface Props {
  block: TabBlock;
  tuning: Tuning;
  fontSize: number;
}

const displayOrder = [5, 4, 3, 2, 1, 0];

export function PlayTabBlock({ block, tuning, fontSize }: Props) {
  return (
    <div className="mb-4 rounded-lg border border-line px-3 py-2">
      {displayOrder.map((stringIndex) => (
        <div key={stringIndex} className="font-mono text-ink" style={{ fontSize: fontSize * 0.8 }}>
          <span className="text-ink-faint">{tuning.openNotes[stringIndex]}|</span>
          {block.lines[stringIndex] || '-'}
        </div>
      ))}
    </div>
  );
}
