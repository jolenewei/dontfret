import { v4 as uuidv4 } from 'uuid';
import { downloadBlob } from './download';
import { supabase } from './supabase';
import type { VoiceMemo } from '../types';

const BUCKET = 'voice-memos';
const SIGNED_URL_TTL_SECONDS = 3600;

function extensionFor(mimeType: string): string {
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('flac')) return 'flac';
  if (mimeType.includes('aac')) return 'aac';
  return 'audio';
}

// Imported files (unlike mic recordings) don't come with a known
// duration up front — read it back from the browser's own decoder.
export function getAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      resolve(audio.duration);
      URL.revokeObjectURL(url);
    });
    audio.addEventListener('error', () => {
      URL.revokeObjectURL(url);
      reject(new Error('could not read that audio file'));
    });
  });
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

export async function downloadVoiceMemo(memo: VoiceMemo): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).download(memo.url);
  if (error) throw error;
  const storedExtension = memo.url.match(/\.([a-z0-9]+)$/i)?.[1];
  const extension = storedExtension && storedExtension !== 'audio' ? storedExtension : extensionFor(data.type);
  const label = memo.label?.trim().replace(/[\\/:*?"<>|]/g, '-') || `voice-memo-${memo.id.slice(0, 8)}`;
  downloadBlob(`${label}.${extension}`, data);
}
