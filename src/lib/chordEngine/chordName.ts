import { noteNameToSemitone, semitoneToNoteName } from './notes';

export interface ParsedChordName {
  root: string; // as written, e.g. "F#", "Bb"
  rootSemitone: number;
  quality: string; // everything after the root, e.g. "m7", "sus4", ""
  bass: string | null; // slash-chord bass note, if any
}

const ROOT_RE = /^([A-G])(#|b)?/;

export function parseChordName(name: string): ParsedChordName | null {
  const [beforeSlash, afterSlash] = name.split('/');
  const match = ROOT_RE.exec(beforeSlash);
  if (!match) return null;
  const root = match[0];
  let rootSemitone: number;
  try {
    rootSemitone = noteNameToSemitone(root);
  } catch {
    return null;
  }
  return {
    root,
    rootSemitone,
    quality: beforeSlash.slice(root.length),
    bass: afterSlash ?? null,
  };
}

export function formatChordName(rootSemitone: number, quality: string, preferFlats: boolean, bass?: string | null): string {
  const root = semitoneToNoteName(rootSemitone, preferFlats);
  return bass ? `${root}${quality}/${bass}` : `${root}${quality}`;
}

// Non-destructive: shifts a chord name by n semitones, keeping quality and
// slash-bass suffix intact. Used for view-level transpose (spec §6).
export function transposeChordName(name: string, semitones: number): string {
  const parsed = parseChordName(name);
  if (!parsed) return name;
  const preferFlats = parsed.root.includes('b') || (parsed.bass?.includes('b') ?? false);
  const newRootSemitone = ((parsed.rootSemitone + semitones) % 12 + 12) % 12;

  let newBass = parsed.bass;
  if (parsed.bass) {
    const bassMatch = ROOT_RE.exec(parsed.bass);
    if (bassMatch) {
      try {
        const bassSemitone = noteNameToSemitone(bassMatch[0]);
        const newBassSemitone = ((bassSemitone + semitones) % 12 + 12) % 12;
        newBass = semitoneToNoteName(newBassSemitone, preferFlats) + parsed.bass.slice(bassMatch[0].length);
      } catch {
        // leave bass as-is if unparseable
      }
    }
  }

  return formatChordName(newRootSemitone, parsed.quality, preferFlats, newBass);
}
