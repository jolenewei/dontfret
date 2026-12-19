import { useState } from 'react';
import type { Collection, Song, SongStatus } from '../../types';
import { STATUS_LABELS } from '../../lib/songStatus';
import { InfoCard } from './InfoCard';
import { SharePanel } from './SharePanel';

interface Props {
  song: Song;
  collections: Collection[];
  onChangeStatus: (status: SongStatus) => void;
  onToggleCollection: (collectionId: string) => void;
  onCreateCollection: (name: string) => void;
  onChangeShare: (patch: Partial<Song>) => void;
}

const STATUSES: SongStatus[] = ['wishlist', 'learning', 'rusty', 'solid'];

export function RepertoirePanel({ song, collections, onChangeStatus, onToggleCollection, onCreateCollection, onChangeShare }: Props) {
  const [editingStatus, setEditingStatus] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [addingCollection, setAddingCollection] = useState(false);

  function submitNewCollection() {
    const name = newCollectionName.trim();
    if (name) onCreateCollection(name);
    setNewCollectionName('');
    setAddingCollection(false);
  }

  return (
    <>
      <InfoCard label="status" onClick={editingStatus ? undefined : () => setEditingStatus(true)}>
        {editingStatus ? (
          <div onClick={(e) => e.stopPropagation()} className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    onChangeStatus(s);
                    setEditingStatus(false);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-xs ${
                    s === song.status ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink-soft hover:text-ink'
                  }`}
                >
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
            <button onClick={() => setEditingStatus(false)} className="self-start text-xs text-accent hover:underline">
              done
            </button>
          </div>
        ) : (
          <span className="w-fit rounded-full border border-accent-dim px-3 py-1 text-sm font-semibold text-accent">
            {STATUS_LABELS[song.status]}
          </span>
        )}
      </InfoCard>

      <InfoCard label="collections & sharing" className="col-span-2 sm:col-span-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {collections.map((c) => {
            const active = song.collectionIds.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => onToggleCollection(c.id)}
                className={`rounded-full border px-2.5 py-1 text-xs ${
                  active ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                }`}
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
              className="w-32 rounded-full border border-line bg-panel-2 px-2.5 py-1 text-xs text-ink outline-none"
            />
          ) : (
            <button
              onClick={() => setAddingCollection(true)}
              className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-ink-faint hover:text-ink"
            >
              + new
            </button>
          )}

          <div className="mx-1 h-4 w-px bg-line" />

          <SharePanel song={song} onChange={onChangeShare} />
        </div>
      </InfoCard>
    </>
  );
}
