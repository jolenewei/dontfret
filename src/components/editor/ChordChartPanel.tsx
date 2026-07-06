import { ChordDiagram } from '../chords/ChordDiagram';
import { resolveVoicing } from '../../lib/chordEngine/resolve';
import type { ChordVoicing, Song } from '../../types';

interface Props {
  names: string[];
  song: Song;
  ownerVoicings: ChordVoicing[];
}

export function ChordChartPanel({ names, song, ownerVoicings }: Props) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-faint">chords used</div>
      {names.length === 0 ? (
        <p className="text-xs text-ink-faint">no chords yet</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {names.map((name) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <ChordDiagram voicing={resolveVoicing(name, { song, ownerVoicings })} size={64} />
              <span className="truncate text-[11px] font-medium text-ink-soft">{name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
