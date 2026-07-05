import type { Tuning } from '../../types';
import { fretsToMidi, semitoneToNoteName, tuningToOpenMidi } from './notes';

interface Formula {
  suffix: string;
  intervals: number[];
}

// Ordered by specificity — checked before the plain triads so e.g. a
// dominant 7th isn't misread as a bare major chord with an extra note.
const FORMULAS: Formula[] = [
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  { suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: 'add9', intervals: [0, 2, 4, 7] },
  { suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'aug', intervals: [0, 4, 8] },
];

function intervalsFromRoot(pitchClasses: number[], root: number): number[] {
  return [...new Set(pitchClasses.map((pc) => ((pc - root) % 12 + 12) % 12))].sort((a, b) => a - b);
}

function sameSet(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export interface NamedChord {
  name: string;
  root: number;
  bass: number;
  quality: string;
}

// Fret→pitch→formula match (spec §6). frets: length 6, low(6th)→high(1st),
// -1 = muted. Tuning-aware: reads tuning.openNotes as its pitch reference,
// never assumes standard EADGBE (spec §7).
export function nameChordFromFrets(frets: number[], tuning: Tuning): NamedChord | null {
  const openMidi = tuningToOpenMidi(tuning.openNotes);
  const midis = fretsToMidi(frets, openMidi).filter((m): m is number => m !== null);
  if (midis.length === 0) return null;

  const pitchClasses = [...new Set(midis.map((m) => ((m % 12) + 12) % 12))];
  const bassMidi = Math.min(...midis);
  const bass = ((bassMidi % 12) + 12) % 12;

  // Pass 1: prefer the bass note as the root (no slash needed).
  for (const formula of FORMULAS) {
    if (sameSet(intervalsFromRoot(pitchClasses, bass), formula.intervals)) {
      return { name: formatName(bass, formula.suffix), root: bass, bass, quality: formula.suffix };
    }
  }

  // Pass 2: try every other played pitch class as root — first exact
  // match wins, formatted as a slash/inversion.
  for (const root of pitchClasses) {
    if (root === bass) continue;
    for (const formula of FORMULAS) {
      if (sameSet(intervalsFromRoot(pitchClasses, root), formula.intervals)) {
        const name =
          root === bass ? formatName(root, formula.suffix) : `${formatName(root, formula.suffix)}/${semitoneToNoteName(bass)}`;
        return { name, root, bass, quality: formula.suffix };
      }
    }
  }

  // Fallback: no exact formula match (e.g. a partial/ambiguous shape) —
  // name it as a major triad on the bass note so the user always has
  // something to accept or override.
  return { name: formatName(bass, ''), root: bass, bass, quality: '' };
}

function formatName(root: number, suffix: string): string {
  return `${semitoneToNoteName(root)}${suffix}`;
}
