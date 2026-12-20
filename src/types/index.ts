// Source of truth for the DB schema and API. Mirrors build spec §5.
// IDs are UUIDs. Timestamps are ISO strings.

export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export type SongStatus = 'wishlist' | 'learning' | 'solid';

export interface Song {
  id: string;
  ownerId: string;

  title: string;
  artist: string | null;

  tuning: Tuning;
  capo: number;
  key: string | null;
  bpm: number | null;
  durationSeconds: number | null;

  status: SongStatus;
  lastPracticedAt: string | null;
  notes: string;

  blocks: Block[];
  annotations: Annotation[];
  customVoicings: ChordVoicing[];
  voiceMemos: VoiceMemo[];

  collectionIds: string[];
  sortIndex: number;
  strummingPatterns: StrummingPattern[];

  visibility: 'private' | 'unlisted';
  shareToken: string | null;
  shareIncludesAnnotations: boolean;

  createdAt: string;
  updatedAt: string;
}

export type BlockType = Block['type'];

export type Block =
  | LyricBlock
  | ChordBarsBlock
  | TabBlock
  | PickingPatternBlock
  | SectionLabelBlock;

export interface BlockBase {
  id: string;
  order: number;
}

export interface LyricBlock extends BlockBase {
  type: 'lyric';
  text: string;
  chords: AnchoredChord[];
}

export interface AnchoredChord {
  id: string;
  name: string;
  charIndex: number;
}

export interface ChordBarsBlock extends BlockBase {
  type: 'chordBars';
  bars: Bar[];
}

export interface Bar {
  chords: string[];
}

export interface TabBlock extends BlockBase {
  type: 'tab';
  lines: string[];
}

export interface PickingPatternBlock extends BlockBase {
  type: 'picking';
  patternId: string;
  overChord: string | null;
}

export interface SectionLabelBlock extends BlockBase {
  type: 'section';
  label: string;
}

export interface PickingPattern {
  id: string;
  ownerId: string;
  name: string;
  steps: PickingStep[];
}

export interface PickingStep {
  beat: number;
  string: number;
  finger: 'p' | 'i' | 'm' | 'a';
}

export interface ChordVoicing {
  id: string;
  name: string;
  frets: number[]; // length 6, low(6)→high(1); 0 = open, -1 = muted/x
  fingers?: (number | null)[]; // length 6
  baseFret: number;
  source: 'library' | 'custom';
}

export interface Annotation {
  id: string;
  kind: 'draw' | 'note';
  anchorBlockId: string;
  offset: { x: number; y: number };
  paths?: string[];
  text?: string;
  showText?: boolean;
  color?: string;
}

export interface StrummingPattern {
  id: string;
  label: string;
  pattern: string; // freeform, e.g. "D D U U D U"
}

export interface Collection {
  songOrder?: string[];
  id: string;
  ownerId: string;
  name: string;
}

export interface VoiceMemo {
  id: string;
  songId: string;
  url: string;
  label: string | null;
  durationSeconds: number;
  createdAt: string;
}

export interface Tuning {
  openNotes: string[]; // six open-string notes, low(6th)→high(1st)
  name: string;
}

export const STANDARD_TUNING: Tuning = {
  openNotes: ['E', 'A', 'D', 'G', 'B', 'E'],
  name: 'Standard',
};
