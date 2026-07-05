import * as Tone from 'tone';
import type { ChordVoicing, Tuning } from '../../types';
import { fretsToMidi, midiToFrequency, tuningToOpenMidi } from './notes';

let synth: Tone.PolySynth | null = null;

function getSynth(): Tone.PolySynth {
  if (!synth) {
    // Oscillator synth, per spec's "acceptable fallback" (§6) — a sampled
    // acoustic-guitar instrument is the stretch goal, not required for v1.
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.5, sustain: 0.15, release: 1.2 },
    }).toDestination();
  }
  return synth;
}

const STRUM_STAGGER_SECONDS = 0.025;

// Simulates a strum: stagger string onsets low(6th)→high(1st), skip muted
// strings, reusing the exact fret→pitch mapping the auto-namer uses so
// playback is tuning-aware for free (spec §6).
export async function playChordVoicing(voicing: ChordVoicing, tuning: Tuning): Promise<void> {
  await Tone.start();
  const openMidi = tuningToOpenMidi(tuning.openNotes);
  const midis = fretsToMidi(voicing.frets, openMidi);

  const instrument = getSynth();
  const now = Tone.now();
  let stringIndex = 0;
  for (const midi of midis) {
    if (midi !== null) {
      const freq = midiToFrequency(midi);
      instrument.triggerAttackRelease(freq, '1.2n', now + stringIndex * STRUM_STAGGER_SECONDS);
    }
    stringIndex += 1;
  }
}
