import { v4 as uuidv4 } from 'uuid';
import { supabase } from './supabase';
import type { VoiceMemo } from '../types';

const BUCKET = 'voice-memos';
const SIGNED_URL_TTL_SECONDS = 3600;

function extensionFor(mimeType: string): string {
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'audio';
}

// VoiceMemo.url stores the private bucket's storage PATH, not a public
// URL — the bucket isn't public, so playback always goes through a
// freshly-signed URL (see getSignedUrl).
export async function uploadVoiceMemo(
  ownerId: string,
  songId: string,
  blob: Blob,
  durationSeconds: number,
  label: string | null
): Promise<VoiceMemo> {
  const id = uuidv4();
  const path = `${ownerId}/${songId}/${id}.${extensionFor(blob.type)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  return { id, songId, url: path, label, durationSeconds, createdAt: new Date().toISOString() };
}

export async function getSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteVoiceMemo(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
