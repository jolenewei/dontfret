import type { Tuning } from '../../types';

interface Props {
  tuning: Tuning;
  frets: number[];
  onChange: (frets: number[]) => void;
}

const FRET_COLUMNS = ['x', '0', '1', '2', '3', '4', '5', '6'];

// Tap-a-fretboard input: one row per string, tap a column to set that
// string open/muted/fretted. Feeds the auto-namer live (spec §6).
export function FretGridEditor({ tuning, frets, onChange }: Props) {
  function setString(stringIndex: number, value: number) {
    onChange(frets.map((f, i) => (i === stringIndex ? value : f)));
  }

  return (
    <div className="space-y-1.5">
      {frets.map((fret, stringIndex) => (
        <div key={stringIndex} className="flex items-center gap-2">
          <span className="w-5 font-mono text-xs text-ink-faint">{tuning.openNotes[stringIndex]}</span>
          <div className="flex gap-1">
            {FRET_COLUMNS.map((col) => {
              const value = col === 'x' ? -1 : Number(col);
              const active = fret === value;
              return (
                <button
                  key={col}
                  onClick={() => setString(stringIndex, value)}
                  className={`h-6 w-6 rounded text-[11px] ${
                    active ? 'ring-1 ring-ink bg-white text-ink' : 'bg-panel-2 text-ink-faint hover:text-ink'
                  }`}
                >
                  {col}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
