import { useState } from 'react';
import type { Tuning } from '../../types';
import { TUNING_PRESETS, CHROMATIC_NOTE_OPTIONS, findPresetByNotes } from '../../lib/tunings';

interface Props {
  tuning: Tuning;
  capo: number;
  onChangeTuning: (tuning: Tuning) => void;
  onChangeCapo: (capo: number) => void;
}

const CUSTOM_LABEL = 'custom';

export function TuningPicker({ tuning, capo, onChangeTuning, onChangeCapo }: Props) {
  const matchedPreset = findPresetByNotes(tuning.openNotes);
  const [showCustom, setShowCustom] = useState(!matchedPreset);

  function handlePresetChange(name: string) {
    if (name === CUSTOM_LABEL) {
      setShowCustom(true);
      return;
    }
    setShowCustom(false);
    const preset = TUNING_PRESETS.find((p) => p.name === name);
    if (preset) onChangeTuning(preset);
  }

  function handleStringChange(stringIndex: number, note: string) {
    const openNotes = tuning.openNotes.map((n, i) => (i === stringIndex ? note : n));
    onChangeTuning({ openNotes, name: 'Custom' });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-faint">
      <label className="flex items-center gap-1.5">
        tuning
        <select
          value={showCustom ? CUSTOM_LABEL : (matchedPreset?.name ?? CUSTOM_LABEL)}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="rounded border border-line bg-panel px-1.5 py-1 text-ink-soft outline-none"
        >
          {TUNING_PRESETS.map((preset) => (
            <option key={preset.name} value={preset.name}>
              {preset.name.toLowerCase()}
            </option>
          ))}
          <option value={CUSTOM_LABEL}>custom</option>
        </select>
      </label>

      {showCustom && (
        <div className="flex items-center gap-1">
          {tuning.openNotes.map((note, i) => (
            <select
              key={i}
              value={note}
              onChange={(e) => handleStringChange(i, e.target.value)}
              className="rounded border border-line bg-panel px-1 py-1 font-mono text-ink-soft outline-none"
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

      <label className="flex items-center gap-1.5">
        capo
        <input
          type="number"
          min={0}
          max={12}
          value={capo}
          onChange={(e) => onChangeCapo(Math.max(0, Math.min(12, Number(e.target.value) || 0)))}
          className="w-12 rounded border border-line bg-panel px-1.5 py-1 text-ink-soft outline-none"
        />
      </label>
    </div>
  );
}
