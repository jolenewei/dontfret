import { useRef, useState } from 'react';
import type { VoiceMemo } from '../../types';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import { useAuth } from '../../lib/auth';
import { downloadVoiceMemo, uploadVoiceMemo, getSignedUrl, deleteVoiceMemo, getAudioDuration } from '../../lib/voiceMemos';
import { ConfirmDialog } from '../ConfirmDialog';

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

function MemoDownload({ memo }: { memo: VoiceMemo }) {
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function download() {
    setStatus('busy');
    try {
      await downloadVoiceMemo(memo);
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <>
      <button
        onClick={download}
        disabled={status === 'busy'}
        aria-label={`download ${memo.label || 'voice memo'}`}
        title="download voice memo"
        className="grid size-7 shrink-0 place-items-center rounded-lg text-accent hover:bg-accent-soft disabled:opacity-50"
      >
        {status === 'busy' ? '…' : (
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
          </svg>
        )}
      </button>
      {status === 'failed' && <span role="alert" className="order-last w-full text-xs text-danger">couldn’t download. try again.</span>}
    </>
  );
}

export function VoiceMemoPanel({ songId, memos, onChange }: Props) {
  const { user } = useAuth();
  const { recording, error, start, stop } = useAudioRecorder();
  const [uploading, setUploading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [deletingMemo, setDeletingMemo] = useState<VoiceMemo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setImportError(null);
    setUploading(true);
    try {
      const durationSeconds = await getAudioDuration(file);
      const label = file.name.replace(/\.[^./]+$/, '');
      const memo = await uploadVoiceMemo(user.id, songId, file, durationSeconds, label);
      onChange([...memos, memo]);
    } catch {
      setImportError("couldn't import that file");
    } finally {
      setUploading(false);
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
    setDeletingMemo(null);
    await deleteVoiceMemo(memo.url);
    onChange(memos.filter((m) => m.id !== memo.id));
  }

  function handleRelabel(memo: VoiceMemo, label: string) {
    onChange(memos.map((m) => (m.id === memo.id ? { ...m, label } : m)));
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-faint">voice memos</div>

      <div className="mb-3 flex gap-2">
        <button
          onClick={handleToggleRecord}
          disabled={uploading}
          className={`flex-1 rounded-full border px-2.5 py-1.5 text-xs ${
            recording ? 'border-info text-info' : 'border-line text-ink-soft hover:text-ink'
          }`}
        >
          {uploading ? 'uploading…' : recording ? '● stop' : '● record'}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex-1 rounded-full border border-line px-2.5 py-1.5 text-xs text-ink-soft hover:text-ink"
        >
          ↑ import
        </button>
        <input ref={fileInputRef} type="file" accept="audio/*,.m4a,.mp4" onChange={handleImportFile} className="hidden" />
      </div>
      {error && <p className="mb-2 text-xs text-info">{error}</p>}
      {importError && <p className="mb-2 text-xs text-info">{importError}</p>}

      {memos.length === 0 ? (
        <p className="text-xs text-ink-faint">no memos yet</p>
      ) : (
        <div className="flex flex-col gap-2">
          {memos.map((memo) => (
            <div key={memo.id} className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line px-2.5 py-1.5">
              <button
                onClick={() => (playingId === memo.id ? handleStopPlayback() : handlePlay(memo))}
                className="text-ink-soft hover:text-ink"
              >
                {playingId === memo.id ? '■' : '▶'}
              </button>
              <input
                defaultValue={memo.label ?? ''}
                onBlur={e => {
                  if (e.target.value !== (memo.label ?? '')) handleRelabel(memo, e.target.value);
                }}
                placeholder="untitled memo"
                className="min-w-0 flex-1 rounded-lg bg-transparent text-xs text-ink-soft outline-none placeholder-ink-faint"
              />
              <span className="text-[11px] text-ink-faint">{formatDuration(memo.durationSeconds)}</span>
              <MemoDownload memo={memo} />
              <button aria-label="delete voice memo" onClick={() => setDeletingMemo(memo)} className="text-ink-faint hover:text-danger">
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {deletingMemo && (
        <ConfirmDialog
          message={`delete "${deletingMemo.label || 'untitled memo'}"? this can't be undone.`}
          onConfirm={() => handleDelete(deletingMemo)}
          onCancel={() => setDeletingMemo(null)}
        />
      )}
    </div>
  );
}
