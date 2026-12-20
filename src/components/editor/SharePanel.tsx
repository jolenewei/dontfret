import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Song } from '../../types';
import { shareUrlFor } from '../../lib/sharing';

interface Props {
  song: Song;
  onChange: (patch: Partial<Song>) => Promise<void>;
}

export function SharePanel({ song, onChange }: Props) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isShared = song.visibility === 'unlisted';

  async function updateSharing(patch: Partial<Song>) {
    setSaving(true);
    setCopied(false);
    setError('');
    try {
      await onChange(patch);
    } catch {
      setError("couldn’t update sharing. try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    if (!song.shareToken) return;
    setError('');
    try {
      await navigator.clipboard.writeText(shareUrlFor(song.shareToken));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("couldn’t copy the link. check clipboard access.");
    }
  }

  return (
    <fieldset disabled={saving} className="flex min-w-0 flex-wrap items-center gap-3 text-xs text-ink-soft disabled:opacity-60">
      <button
        role="switch"
        aria-checked={isShared}
        aria-label="share song"
        title="Turning sharing off invalidates the current link."
        onClick={() => updateSharing(isShared
          ? { visibility: 'private', shareToken: null }
          : { visibility: 'unlisted', shareToken: uuidv4() }
        )}
        className="flex items-center gap-2 rounded-lg"
      >
        <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full p-0.5 ${isShared ? 'bg-accent' : 'bg-line'}`}>
          <span className={`size-4 rounded-full bg-white shadow-sm transition-transform ${isShared ? 'translate-x-4' : ''}`} />
        </span>
        share song
      </button>
      {isShared && song.shareToken && (
        <>
          <button onClick={handleCopy} className="rounded-lg py-1 text-accent hover:underline">
            {copied ? 'copied!' : 'copy link'}
          </button>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              className="accent-accent"
              checked={song.shareIncludesAnnotations}
              onChange={e => updateSharing({ shareIncludesAnnotations: e.target.checked })}
            />
            include comments
          </label>
        </>
      )}
      {error && <span role="alert" className="text-danger">{error}</span>}
    </fieldset>
  );
}
