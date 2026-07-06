import { useState } from 'react';
import type { Collection, Song, SongStatus } from '../../types';
import { formatDate } from '../../lib/formatDate';

interface Props {
  song: Song;
  collections: Collection[];
  onChangeStatus: (status: SongStatus) => void;
  onMarkPracticed: () => void;
  onToggleCollection: (collectionId: string) => void;
  onCreateCollection: (name: string) => void;
}

const STATUSES: SongStatus[] = ['wishlist', 'learning', 'rusty', 'solid'];

export function RepertoirePanel({ song, collections, onChangeStatus, onMarkPracticed, onToggleCollection, onCreateCollection }: Props) {
  const [newCollectionName, setNewCollectionName] = useState('');
  const [addingCollection, setAddingCollection] = useState(false);

  function submitNewCollection() {
    const name = newCollectionName.trim();
    if (name) onCreateCollection(name);
    setNewCollectionName('');
    setAddingCollection(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-faint">
      <label className="flex items-center gap-1.5">
        status
        <select
          value={song.status}
          onChange={(e) => onChangeStatus(e.target.value as SongStatus)}
          className="rounded border border-line bg-panel px-1.5 py-1 text-ink-soft outline-none"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <button onClick={onMarkPracticed} className="rounded-full border border-line px-2 py-1 hover:text-ink">
        practiced today
      </button>
      {song.lastPracticedAt && <span>last practiced {formatDate(song.lastPracticedAt)}</span>}

      <div className="flex flex-wrap items-center gap-1">
        <span>collections</span>
        {collections.map((c) => {
          const active = song.collectionIds.includes(c.id);
          return (
            <button
              key={c.id}
              onClick={() => onToggleCollection(c.id)}
              className={`rounded-full border px-2 py-1 ${active ? 'border-accent-dim text-accent' : 'border-line hover:text-ink'}`}
            >
              {c.name}
            </button>
          );
        })}
        {addingCollection ? (
          <input
            autoFocus
            value={newCollectionName}
            onChange={(e) => setNewCollectionName(e.target.value)}
            onBlur={submitNewCollection}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNewCollection();
              if (e.key === 'Escape') setAddingCollection(false);
            }}
            placeholder="collection name"
            className="w-28 rounded border border-line bg-panel px-1.5 py-1 text-ink-soft outline-none"
          />
        ) : (
          <button onClick={() => setAddingCollection(true)} className="rounded-full border border-line px-2 py-1 hover:text-ink">
            + new
          </button>
        )}
      </div>
    </div>
  );
}
