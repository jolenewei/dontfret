import type { ChordVoicing } from '../../types';
import { parseChordName } from './chordName';

// Open-position reference shapes (absolute frets, low(6th)→high(1st), -1 = muted).
// These double as the "E-shape" and "A-shape" movable barre templates: barring
// at fret F is just `shape.map(f => f < 0 ? -1 : f + F)` (F=0 reproduces the
// open shape itself, e.g. E major / A major).
const E_SHAPE: Record<string, number[]> = {
  major: [0, 2, 2, 1, 0, 0],
  minor: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
  maj7: [0, 2, 1, 1, 0, 0],
  sus4: [0, 2, 2, 2, 0, 0],
};

const A_SHAPE: Record<string, number[]> = {
  major: [-1, 0, 2, 2, 2, 0],
  minor: [-1, 0, 2, 2, 1, 0],
  '7': [-1, 0, 2, 0, 2, 0],
  m7: [-1, 0, 2, 0, 1, 0],
  maj7: [-1, 0, 2, 1, 2, 0],
  sus2: [-1, 0, 2, 2, 0, 0],
  sus4: [-1, 0, 2, 2, 3, 0],
};

// A few open-position shapes that don't fit the E/A barre templates and are
// common enough to special-case for a nicer diagram than a high barre.
const OPEN_OVERRIDES: Record<string, number[]> = {
  C: [-1, 3, 2, 0, 1, 0],
  Cmaj7: [-1, 3, 2, 0, 0, 0],
  C7: [-1, 3, 2, 3, 1, 0],
  D: [-1, -1, 0, 2, 3, 2],
  Dm: [-1, -1, 0, 2, 3, 1],
  D7: [-1, -1, 0, 2, 1, 2],
  Dmaj7: [-1, -1, 0, 2, 2, 2],
  Dm7: [-1, -1, 0, 2, 1, 1],
  Dsus2: [-1, -1, 0, 2, 3, 0],
  Dsus4: [-1, -1, 0, 2, 3, 3],
  G: [3, 2, 0, 0, 0, 3],
  Gmaj7: [3, 2, 0, 0, 0, 2],
  G7: [3, 2, 0, 0, 0, 1],
  A: [-1, 0, 2, 2, 2, 0],
  Am: [-1, 0, 2, 2, 1, 0],
  A7: [-1, 0, 2, 0, 2, 0],
  Amaj7: [-1, 0, 2, 1, 2, 0],
  Am7: [-1, 0, 2, 0, 1, 0],
  Asus2: [-1, 0, 2, 2, 0, 0],
  Asus4: [-1, 0, 2, 2, 3, 0],
  E: [0, 2, 2, 1, 0, 0],
  Em: [0, 2, 2, 0, 0, 0],
  E7: [0, 2, 0, 1, 0, 0],
  Emaj7: [0, 2, 1, 1, 0, 0],
  Em7: [0, 2, 0, 0, 0, 0],
  Esus4: [0, 2, 2, 2, 0, 0],
  B7: [-1, 2, 1, 2, 0, 2],
  Bm: [-1, 2, 4, 4, 3, 2],
};

const QUALITY_ALIASES: Record<string, keyof typeof E_SHAPE | 'sus2'> = {
  '': 'major',
  maj: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  '-': 'minor',
  '7': '7',
  dom7: '7',
  maj7: 'maj7',
  M7: 'maj7',
  m7: 'm7',
  min7: 'm7',
  '-7': 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
};

function normalizeQuality(quality: string): string | null {
  if (quality in QUALITY_ALIASES) return QUALITY_ALIASES[quality];
  return null;
}

function shapeForFret(shape: number[], fret: number): number[] {
  return shape.map((f) => (f < 0 ? -1 : f + fret));
}

// Generates a movable-barre voicing for any root/quality, preferring
// whichever of the E-shape / A-shape templates lands at a lower (more
// playable) fret. Returns null if the quality isn't covered by either
// template (e.g. dim, aug — not built into the v1 library).
function generateVoicing(rootSemitone: number, quality: string): ChordVoicing | null {
  const canonical = normalizeQuality(quality);
  if (!canonical) return null;

  const E_ROOT = 4; // semitone of E
  const A_ROOT = 9; // semitone of A
  const fretFromE = ((rootSemitone - E_ROOT) % 12 + 12) % 12;
  const fretFromA = ((rootSemitone - A_ROOT) % 12 + 12) % 12;

  const candidates: { fret: number; frets: number[] }[] = [];
  if (canonical in E_SHAPE) {
    candidates.push({ fret: fretFromE, frets: shapeForFret(E_SHAPE[canonical], fretFromE) });
  }
  if (canonical in A_SHAPE) {
    candidates.push({ fret: fretFromA, frets: shapeForFret(A_SHAPE[canonical], fretFromA) });
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.fret - b.fret);
  const chosen = candidates[0];

  return {
    id: `builtin:${rootSemitone}:${canonical}:${chosen.fret}`,
    name: '',
    frets: chosen.frets,
    baseFret: chosen.fret === 0 ? 1 : chosen.fret,
    source: 'library',
  };
}

export function getBuiltInVoicing(name: string): ChordVoicing | null {
  if (name in OPEN_OVERRIDES) {
    return {
      id: `builtin:open:${name}`,
      name,
      frets: OPEN_OVERRIDES[name],
      baseFret: 1,
      source: 'library',
    };
  }

  const parsed = parseChordName(name);
  if (!parsed) return null;

  const generated = generateVoicing(parsed.rootSemitone, parsed.quality);
  if (!generated) return null;
  return { ...generated, name };
}
