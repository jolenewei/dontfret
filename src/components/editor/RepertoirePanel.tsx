import { useState } from 'react';
import type { Collection, Song, SongStatus } from '../../types';
import { STATUS_LABELS } from '../../lib/songStatus';
import { InfoCard } from './InfoCard';
import { SharePanel } from './SharePanel';

interface Props {
  song: Song;
  collections: Collection[];
  onChangeStatus: (status: SongStatus) => void;
  onToggleCollection: (collectionId: string) => Promise<void>;
  onChangeShare: (patch: Partial<Song>) => Promise<void>;
}

const STATUSES: SongStatus[] = ['wishlist', 'learning', 'solid'];

export function RepertoirePanel({ song, collections, onChangeStatus, onToggleCollection, onChangeShare }: Props) {
  const [editingStatus, setEditingStatus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle(id: string) {
    setBusy(true);
    setFailed(false);
    try {
      await onToggleCollection(id);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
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
          <details className="w-full text-xs">
            <summary className="cursor-pointer py-1 text-accent">
              add to collection {song.collectionIds.length > 0 && `(${collections.filter(c => song.collectionIds.includes(c.id)).length})`}
            </summary>
            <div className="my-2 flex max-h-40 flex-wrap gap-2 overflow-auto">
              {collections.map(c => (
                <button key={c.id} disabled={busy} onClick={() => toggle(c.id)}
                  aria-pressed={song.collectionIds.includes(c.id)}
                  className="rounded-lg border border-line px-3 py-2 wrap-anywhere aria-pressed:border-accent-dim aria-pressed:bg-accent-soft aria-pressed:text-accent">
                  {song.collectionIds.includes(c.id) && '✓ '}{c.name}
                </button>
              ))}
            </div>
            {failed && <p role="alert" className="text-danger">couldn’t update collection. try again.</p>}
          </details>
          <SharePanel song={song} onChange={onChangeShare} />
        </div>
      </InfoCard>
    </>
  );
}
