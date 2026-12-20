import { v4 as uuidv4 } from 'uuid';
import { supabase } from './supabase';
import { STANDARD_TUNING, type Song } from '../types';

// DB rows are snake_case; the app's Song type is camelCase. These two
// functions are the only place that boundary is crossed.
interface SongRow {
  id: string;
  owner_id: string;
  title: string;
  artist: string | null;
  tuning: Song['tuning'];
  capo: number;
  key: string | null;
  bpm: number | null;
  duration_seconds: number | null;
  status: Song['status'] | 'rusty';
  last_practiced_at: string | null;
  notes: string;
  blocks: Song['blocks'];
  annotations: Song['annotations'];
  custom_voicings: Song['customVoicings'];
  voice_memos: Song['voiceMemos'];
  collection_ids: string[];
  sort_index: number;
  strumming_patterns: Song['strummingPatterns'];
  visibility: Song['visibility'];
  share_token: string | null;
  share_includes_annotations: boolean;
  created_at: string;
  updated_at: string;
}

function rowToSong(row: SongRow): Song {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    artist: row.artist,
    tuning: row.tuning,
    capo: row.capo,
    key: row.key,
    bpm: row.bpm,
    durationSeconds: row.duration_seconds,
    status: row.status === 'rusty' ? 'learning' : row.status,
    lastPracticedAt: row.last_practiced_at,
    notes: row.notes,
    blocks: row.blocks ?? [],
    annotations: row.annotations ?? [],
    customVoicings: row.custom_voicings ?? [],
    voiceMemos: row.voice_memos ?? [],
    collectionIds: row.collection_ids ?? [],
    sortIndex: row.sort_index,
    strummingPatterns: row.strumming_patterns ?? [],
    visibility: row.visibility,
    shareToken: row.share_token,
    shareIncludesAnnotations: row.share_includes_annotations,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Patch is a partial Song (camelCase); this maps only the keys present
// to their snake_case column names for insert/update payloads.
function songPatchToRow(patch: Partial<Song>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if ('title' in patch) row.title = patch.title;
  if ('artist' in patch) row.artist = patch.artist;
  if ('tuning' in patch) row.tuning = patch.tuning;
  if ('capo' in patch) row.capo = patch.capo;
  if ('key' in patch) row.key = patch.key;
  if ('bpm' in patch) row.bpm = patch.bpm;
  if ('durationSeconds' in patch) row.duration_seconds = patch.durationSeconds;
  if ('status' in patch) row.status = patch.status;
  if ('lastPracticedAt' in patch) row.last_practiced_at = patch.lastPracticedAt;
  if ('notes' in patch) row.notes = patch.notes;
  if ('blocks' in patch) row.blocks = patch.blocks;
  if ('annotations' in patch) row.annotations = patch.annotations;
  if ('customVoicings' in patch) row.custom_voicings = patch.customVoicings;
  if ('voiceMemos' in patch) row.voice_memos = patch.voiceMemos;
  if ('collectionIds' in patch) row.collection_ids = patch.collectionIds;
  if ('sortIndex' in patch) row.sort_index = patch.sortIndex;
  if ('strummingPatterns' in patch) row.strumming_patterns = patch.strummingPatterns;
  if ('visibility' in patch) row.visibility = patch.visibility;
  if ('shareToken' in patch) row.share_token = patch.shareToken;
  if ('shareIncludesAnnotations' in patch) row.share_includes_annotations = patch.shareIncludesAnnotations;
  return row;
}

export async function listSongs(): Promise<Song[]> {
  const { data, error } = await supabase
    .from('songs')
    .select('*')
    .order('sort_index', { ascending: true });
  if (error) throw error;
  return (data as SongRow[]).map(rowToSong);
}

export async function createSong(patch: Partial<Song> = {}): Promise<Song> {
  const row = {
    title: 'untitled song',
    tuning: STANDARD_TUNING,
    status: 'wishlist',
    blocks: [{ id: uuidv4(), order: 0, type: 'lyric', text: '', chords: [] }],
    ...songPatchToRow(patch),
  };
  const { data, error } = await supabase.from('songs').insert(row).select().single();
  if (error) throw error;
  return rowToSong(data as SongRow);
}

export async function updateSong(id: string, patch: Partial<Song>): Promise<Song> {
  const { data, error } = await supabase
    .from('songs')
    .update(songPatchToRow(patch))
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return rowToSong(data as SongRow);
}

export async function deleteSong(id: string): Promise<void> {
  const { error } = await supabase.from('songs').delete().eq('id', id);
  if (error) throw error;
}
