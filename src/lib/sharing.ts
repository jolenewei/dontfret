import { supabase } from './supabase';
import type { Song } from '../types';

// Mirrors songs.ts's row shape/mapping — kept local since this is the one
// place an anonymous (unauthenticated) caller reads a song at all.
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

export function shareUrlFor(token: string): string {
  return `${window.location.origin}/s/${token}`;
}

// The only read path an unauthenticated visitor has to someone else's
// song — see migration 0005_sharing.sql for why this is an RPC and not
// a table policy.
export async function getSharedSong(token: string): Promise<Song | null> {
  const { data, error } = await supabase.rpc('get_shared_song', { p_token: token });
  if (error) throw error;
  const row = (data as SongRow[] | null)?.[0];
  return row ? rowToSong(row) : null;
}
