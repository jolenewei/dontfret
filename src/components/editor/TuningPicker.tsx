import { useState } from 'react';
import type { Tuning } from '../../types';
import { TUNING_PRESETS, CHROMATIC_NOTE_OPTIONS, findPresetByNotes } from '../../lib/tunings';
import { InfoCard } from './InfoCard';

interface Props {
  tuning: Tuning;
  capo: number;
  onChangeTuning: (tuning: Tuning) => void;
  onChangeCapo: (capo: number) => void;
}

const CUSTOM_LABEL = 'custom';

export function TuningPicker({ tuning, capo, onChangeTuning, onChangeCapo }: Props) {
  const matchedPreset = findPresetByNotes(tuning.openNotes);
  const [editingTuning, setEditingTuning] = useState(false);
  const [editingCapo, setEditingCapo] = useState(false);
  const [showCustom, setShowCustom] = useState(!matchedPreset);

  function handlePresetChange(name: string) {
    if (name === CUSTOM_LABEL) {
      setShowCustom(true);
      return;
    }
    setShowCustom(false);
    const preset = TUNING_PRESETS.find((p) => p.name === name);
    if (preset) onChangeTuning(preset);
    setEditingTuning(false);
  }

  function handleStringChange(stringIndex: number, note: string) {
    const openNotes = tuning.openNotes.map((n, i) => (i === stringIndex ? note : n));
    onChangeTuning({ openNotes, name: 'Custom' });
  }

  const tuningLabel = matchedPreset ? matchedPreset.name.toLowerCase() : tuning.openNotes.join(' ').toLowerCase();

  return (
    <>
      <InfoCard label="tuning" onClick={editingTuning ? undefined : () => setEditingTuning(true)}>
        {editingTuning ? (
          <div onClick={(e) => e.stopPropagation()} className="flex flex-col gap-2">
            <select
              value={showCustom ? CUSTOM_LABEL : (matchedPreset?.name ?? CUSTOM_LABEL)}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="rounded-xl border border-line bg-panel-2 px-2 py-1.5 text-sm text-ink outline-none"
            >
              {TUNING_PRESETS.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {preset.name.toLowerCase()}
                </option>
              ))}
              <option value={CUSTOM_LABEL}>custom</option>
            </select>

            {showCustom && (
              <div className="flex flex-wrap items-center gap-1">
                {tuning.openNotes.map((note, i) => (
                  <select
                    key={i}
                    value={note}
                    onChange={(e) => handleStringChange(i, e.target.value)}
                    className="rounded-lg border border-line bg-panel-2 px-1 py-1 font-mono text-xs text-ink outline-none"
                  >
                    {CHROMATIC_NOTE_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            )}

            <button onClick={() => setEditingTuning(false)} className="self-start text-xs text-accent hover:underline">
              done
            </button>
          </div>
        ) : (
          <span className="text-sm font-semibold text-ink">{tuningLabel}</span>
        )}
      </InfoCard>

      <InfoCard label="capo" onClick={editingCapo ? undefined : () => setEditingCapo(true)}>
        {editingCapo ? (
          <input
            type="number"
            autoFocus
            min={0}
            max={12}
            defaultValue={capo}
            onClick={(e) => e.stopPropagation()}
            onBlur={e => {
              const next = Math.max(0, Math.min(12, Number(e.target.value) || 0));
              if (next !== capo) onChangeCapo(next);
              setEditingCapo(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setEditingCapo(false);
            }}
            className="w-16 rounded-xl border border-line bg-panel-2 px-2 py-1.5 text-sm text-ink outline-none"
          />
        ) : (
          <span className="text-sm font-semibold text-ink">{capo > 0 ? `capo ${capo}` : 'no capo'}</span>
        )}
      </InfoCard>
    </>
  );
}
