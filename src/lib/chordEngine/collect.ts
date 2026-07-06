import type { Block } from '../../types';

// Walks every block shape that can carry a chord (anchored lyric chords,
// bar chords, a picking block's single overChord) and returns the unique
// names in first-seen order, for the editor's "chords used" sidebar.
export function collectChordNames(blocks: Block[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];

  function add(name: string | null | undefined) {
    if (!name || seen.has(name)) return;
    seen.add(name);
    names.push(name);
  }

  for (const block of blocks) {
    if (block.type === 'lyric') {
      block.chords.forEach((c) => add(c.name));
    } else if (block.type === 'chordBars') {
      block.bars.forEach((bar) => bar.chords.forEach(add));
    } else if (block.type === 'picking') {
      add(block.overChord);
    }
  }

  return names;
}
