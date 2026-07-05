import type { Tuning } from '../types';
import { SHARP_NAMES } from './chordEngine/notes';

// Six open-string notes, low(6th)→high(1st). Spec §7.
export const TUNING_PRESETS: Tuning[] = [
  { name: 'Standard', openNotes: ['E', 'A', 'D', 'G', 'B', 'E'] },
  { name: 'Drop D', openNotes: ['D', 'A', 'D', 'G', 'B', 'E'] },
  { name: 'DADGAD', openNotes: ['D', 'A', 'D', 'G', 'A', 'D'] },
  { name: 'Open G', openNotes: ['D', 'G', 'D', 'G', 'B', 'D'] },
  { name: 'Open D', openNotes: ['D', 'A', 'D', 'F#', 'A', 'D'] },
  { name: 'Half-step down', openNotes: ['Eb', 'Ab', 'Db', 'Gb', 'Bb', 'Eb'] },
];

export const CHROMATIC_NOTE_OPTIONS = SHARP_NAMES;

export function findPresetByNotes(openNotes: string[]): Tuning | undefined {
  return TUNING_PRESETS.find((preset) => preset.openNotes.join(',') === openNotes.join(','));
}
