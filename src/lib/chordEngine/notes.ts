// Shared pitch utilities. Every part of the chord engine (auto-namer,
// diagram library, transpose, playback) goes through these so tuning is
// never hardcoded to standard EADGBE (spec §7).

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

export function noteNameToSemitone(note: string): number {
  const semitone = NOTE_TO_SEMITONE[note];
  if (semitone === undefined) throw new Error(`unrecognized note name: ${note}`);
  return semitone;
}

export function semitoneToNoteName(semitone: number, preferFlats = false): string {
  const normalized = ((semitone % 12) + 12) % 12;
  return (preferFlats ? FLAT_NAMES : SHARP_NAMES)[normalized];
}

// Default open-string MIDI notes for standard tuning, low(6th)→high(1st).
const STANDARD_OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4

// Resolves each open string to a MIDI note for the given tuning, picking
// the octave closest to the standard-tuning default for that string —
// this keeps alternate tunings (Drop D, DADGAD, Open G…) sounding in the
// right register without storing octave info in Tuning itself.
export function tuningToOpenMidi(openNotes: string[]): number[] {
  return openNotes.map((note, i) => {
    const pitchClass = noteNameToSemitone(note);
    const target = STANDARD_OPEN_MIDI[i] ?? STANDARD_OPEN_MIDI[STANDARD_OPEN_MIDI.length - 1];
    const base = pitchClass + 12 * Math.floor((target - pitchClass) / 12);
    const candidates = [base - 12, base, base + 12];
    return candidates.reduce((best, candidate) =>
      Math.abs(candidate - target) < Math.abs(best - target) ? candidate : best
    );
  });
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// frets: length 6, low(6th)→high(1st); -1 = muted/x.
export function fretsToMidi(frets: number[], openMidi: number[]): (number | null)[] {
  return frets.map((fret, i) => (fret < 0 ? null : openMidi[i] + fret));
}
