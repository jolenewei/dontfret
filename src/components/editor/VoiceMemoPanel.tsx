import { useState } from 'react';
import type { VoiceMemo } from '../../types';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import { useAuth } from '../../lib/auth';
import { uploadVoiceMemo, getSignedUrl, deleteVoiceMemo } from '../../lib/voiceMemos';

interface Props {
  songId: string;
  memos: VoiceMemo[];
  onChange: (memos: VoiceMemo[]) => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function VoiceMemoPanel({ songId, memos, onChange }: Props) {
  const { user } = useAuth();
  const { recording, error, start, stop } = useAudioRecorder();
  const [uploading, setUploading] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  async function handleToggleRecord() {
    if (recording) {
      const result = await stop();
      if (!result || !user) return;
      setUploading(true);
      const memo = await uploadVoiceMemo(user.id, songId, result.blob, result.durationSeconds, null);
      onChange([...memos, memo]);
      setUploading(false);
    } else {
      start();
    }
  }

  async function handlePlay(memo: VoiceMemo) {
    audioEl?.pause();
    const url = await getSignedUrl(memo.url);
    const el = new Audio(url);
    el.onended = () => setPlayingId(null);
    setAudioEl(el);
    setPlayingId(memo.id);
    el.play();
  }

  function handleStopPlayback() {
    audioEl?.pause();
    setPlayingId(null);
  }

  async function handleDelete(memo: VoiceMemo) {
    await deleteVoiceMemo(memo.url);
    onChange(memos.filter((m) => m.id !== memo.id));
  }

  function handleRelabel(memo: VoiceMemo, label: string) {
    onChange(memos.map((m) => (m.id === memo.id ? { ...m, label } : m)));
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-faint">
      <span>voice memos</span>
      <button
        onClick={handleToggleRecord}
        disabled={uploading}
        className={`rounded-full border px-2.5 py-1 ${recording ? 'border-warn text-warn' : 'border-line hover:text-ink'}`}
      >
        {uploading ? 'uploading…' : recording ? '● stop' : '● record'}
      </button>
      {error && <span className="text-warn">{error}</span>}

      {memos.map((memo) => (
        <div key={memo.id} className="flex items-center gap-1.5 rounded-full border border-line px-2 py-1">
          <button
            onClick={() => (playingId === memo.id ? handleStopPlayback() : handlePlay(memo))}
            className="hover:text-ink"
          >
            {playingId === memo.id ? '■' : '▶'}
          </button>
          <input
            value={memo.label ?? ''}
            onChange={(e) => handleRelabel(memo, e.target.value)}
            placeholder="untitled memo"
            className="w-20 bg-transparent text-ink-soft outline-none placeholder-ink-faint"
          />
          <span>{formatDuration(memo.durationSeconds)}</span>
          <button onClick={() => handleDelete(memo)} className="text-ink-faint hover:text-warn">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
