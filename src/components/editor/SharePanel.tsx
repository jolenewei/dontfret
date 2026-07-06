import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Song } from '../../types';
import { shareUrlFor } from '../../lib/sharing';

interface Props {
  song: Song;
  onChange: (patch: Partial<Song>) => void;
}

export function SharePanel({ song, onChange }: Props) {
  const [copied, setCopied] = useState(false);
  const isShared = song.visibility === 'unlisted';

  function handleToggle() {
    if (isShared) {
      onChange({ visibility: 'private' });
    } else {
      onChange({ visibility: 'unlisted', shareToken: song.shareToken ?? uuidv4() });
    }
  }

  function handleRegenerate() {
    onChange({ shareToken: uuidv4() });
  }

  function handleCopy() {
    if (!song.shareToken) return;
    navigator.clipboard.writeText(shareUrlFor(song.shareToken));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
      <span className="mr-0.5 text-ink-faint">sharing</span>
      <button
        onClick={handleToggle}
        className={`rounded-full border px-2.5 py-1 ${isShared ? 'border-accent-dim text-accent' : 'border-line hover:text-ink'}`}
      >
        {isShared ? 'unlisted' : 'private'}
      </button>
      {isShared && song.shareToken && (
        <>
          <button onClick={handleCopy} className="rounded-full border border-line px-2.5 py-1 hover:text-ink">
            {copied ? 'copied!' : 'copy link'}
          </button>
          <button onClick={handleRegenerate} className="rounded-full border border-line px-2.5 py-1 hover:text-ink">
            regenerate link
          </button>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={song.shareIncludesAnnotations}
              onChange={(e) => onChange({ shareIncludesAnnotations: e.target.checked })}
            />
            include comments
          </label>
        </>
      )}
    </div>
  );
}
