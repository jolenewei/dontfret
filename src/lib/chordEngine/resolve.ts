import type { ChordVoicing, Song } from '../../types';
import { getBuiltInVoicing } from './library';

export interface ResolveContext {
  song?: Pick<Song, 'customVoicings'> | null;
  ownerVoicings?: ChordVoicing[];
}

const FALLBACK_VOICING = (name: string): ChordVoicing => ({
  id: `fallback:${name}`,
  name,
  frets: [-1, -1, -1, -1, -1, -1],
  baseFret: 1,
  source: 'library',
});

// Single resolver used everywhere a diagram renders (spec §6):
// per-song override → owner's custom library → built-in library.
export function resolveVoicing(name: string, ctx: ResolveContext = {}): ChordVoicing {
  const perSong = ctx.song?.customVoicings?.find((v) => v.name === name);
  if (perSong) return perSong;

  const ownerCustom = ctx.ownerVoicings?.find((v) => v.name === name);
  if (ownerCustom) return ownerCustom;

  return getBuiltInVoicing(name) ?? FALLBACK_VOICING(name);
}
