import type { PickingStep } from '../../types';

interface Props {
  steps: PickingStep[];
  onChange?: (steps: PickingStep[]) => void;
  beats?: number;
}

const STRINGS = 6; // 1 (high E) ... 6 (low E)
const FINGER_CYCLE: (PickingStep['finger'] | null)[] = [null, 'p', 'i', 'm', 'a'];

// A beat x string grid for fingerpicking patterns (PIMA). Interactive
// when `onChange` is passed; otherwise a compact read-only preview.
export function PickingPatternGrid({ steps, onChange, beats = 8 }: Props) {
  const editable = !!onChange;

  function fingerAt(beat: number, string: number): PickingStep['finger'] | null {
    return steps.find((s) => s.beat === beat && s.string === string)?.finger ?? null;
  }

  function cycle(beat: number, string: number) {
    if (!onChange) return;
    const current = fingerAt(beat, string);
    const next = FINGER_CYCLE[(FINGER_CYCLE.indexOf(current) + 1) % FINGER_CYCLE.length];
    const withoutCell = steps.filter((s) => !(s.beat === beat && s.string === string));
    onChange(next ? [...withoutCell, { beat, string, finger: next }] : withoutCell);
  }

  return (
    <div className="inline-block">
      {Array.from({ length: STRINGS }).map((_, i) => {
        const stringNumber = STRINGS - i; // display high(1) at top, low(6) at bottom
        return (
          <div key={stringNumber} className="flex items-center gap-1">
            <span className="w-3 font-mono text-[10px] text-ink-faint">{stringNumber}</span>
            {Array.from({ length: beats }).map((_, beatIdx) => {
              const beat = beatIdx + 1;
              const finger = fingerAt(beat, stringNumber);
              return (
                <button
                  key={beat}
                  disabled={!editable}
                  onClick={() => cycle(beat, stringNumber)}
                  className={`m-0.5 flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold ${
                    finger ? 'ring-1 ring-ink bg-white text-ink' : 'bg-panel-2 text-ink-faint'
                  } ${editable ? 'hover:ring-1 hover:ring-accent-dim' : ''}`}
                >
                  {finger ?? ''}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
