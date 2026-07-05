// Identifies a chord regardless of which block shape it lives in — an
// id'd AnchoredChord on a lyric line, a bare string inside a chord-bars
// bar, or the single overChord on a picking-pattern block. Lets one
// ChordPopover instance view/rename/delete any of them (spec §6).
export type ChordTarget =
  | { kind: 'lyric'; blockId: string; chordId: string }
  | { kind: 'bar'; blockId: string; barIndex: number; chordIndex: number }
  | { kind: 'picking'; blockId: string };
