import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useSongStore } from '../store/useSongStore';
import { useCollectionStore } from '../store/useCollectionStore';
import { formatDate } from '../lib/formatDate';
import { exportAllSongs } from '../lib/chordpro/export';
import { chordProToSongData, type ImportedSongData } from '../lib/chordpro/import';
import { importScreenshotViaOCR } from '../lib/screenshotImport';
import { downloadTextFile } from '../lib/download';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Song, SongStatus } from '../types';

const STATUS_FILTERS: (SongStatus | 'all')[] = ['all', 'wishlist', 'learning', 'rusty', 'solid'];
const STATUS_ORDER: Record<SongStatus, number> = { wishlist: 0, learning: 1, rusty: 2, solid: 3 };

type SortMode = 'created' | 'alpha' | 'artist' | 'status' | 'custom';
const SORT_LABEL: Record<SortMode, string> = {
  created: 'date added',
  alpha: 'alphabetical',
  artist: 'artist',
  status: 'status',
  custom: 'custom order',
};

export function HomePage() {
  const { user, signOut } = useAuth();
  const { songs, loading, fetchSongs, addSong, removeSong, editSong } = useSongStore();
  const { collections, fetchCollections } = useCollectionStore();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SongStatus | 'all'>('all');
  const [collectionFilter, setCollectionFilter] = useState<'all' | string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('created');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importingScreenshot, setImportingScreenshot] = useState(false);
  const [deletingSong, setDeletingSong] = useState<Song | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchSongs();
    fetchCollections();
  }, [fetchSongs, fetchCollections]);

  async function handleAdd() {
    const song = await addSong();
    navigate(`/song/${song.id}`);
  }

  function handleExportAll() {
    downloadTextFile('dont-fret-library.cho', exportAllSongs(songs));
  }

  async function landImportedSong(imported: ImportedSongData) {
    const song = await addSong({
      title: imported.title,
      artist: imported.artist,
      key: imported.key,
      bpm: imported.bpm,
      capo: imported.capo,
      tuning: imported.tuning,
      blocks: imported.blocks,
    });
    navigate(`/song/${song.id}`);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      await landImportedSong(chordProToSongData(text));
    } catch {
      setImportError("couldn't read that file — make sure it's a ChordPro (.cho/.crd/.pro/.txt) file.");
    }
  }

  async function handleImportScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportingScreenshot(true);
    try {
      await landImportedSong(await importScreenshotViaOCR(file));
    } catch {
      setImportError("couldn't read that screenshot — try a clearer image, or use ChordPro import instead.");
    } finally {
      setImportingScreenshot(false);
    }
  }

  const visibleSongs = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = songs.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (collectionFilter !== 'all' && !s.collectionIds.includes(collectionFilter)) return false;
      if (query) {
        const haystack = `${s.title} ${s.artist ?? ''} ${s.notes}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    list = [...list];
    switch (sortMode) {
      case 'created':
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case 'alpha':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'artist':
        list.sort((a, b) => (a.artist ?? '').localeCompare(b.artist ?? ''));
        break;
      case 'status':
        list.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        break;
      case 'custom':
        list.sort((a, b) => a.sortIndex - b.sortIndex);
        break;
    }
    return list;
  }, [songs, search, statusFilter, collectionFilter, sortMode]);

  function handleDrop(targetId: string) {
    if (!draggedId || draggedId === targetId || sortMode !== 'custom') return;
    const ids = visibleSongs.map((s) => s.id);
    const fromIndex = ids.indexOf(draggedId);
    const toIndex = ids.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1) return;
    const reordered = [...ids];
    reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, draggedId);
    reordered.forEach((id, i) => editSong(id, { sortIndex: i }));
    setDraggedId(null);
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div className="shrink-0 text-sm font-bold tracking-wide">
          <span className="text-accent">▚</span> don't fret
        </div>
        <div className="flex min-w-0 items-center gap-2 text-xs text-ink-faint sm:gap-3">
          <span className="hidden truncate sm:inline">{user?.email}</span>
          <button onClick={() => signOut()} className="shrink-0 rounded-full border border-line px-3 py-1 hover:text-ink">
            sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg text-ink">your songs</h1>
          <div className="flex items-center gap-2">
            <input ref={fileInputRef} type="file" accept=".cho,.crd,.pro,.txt" onChange={handleImportFile} className="hidden" />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-line px-3 py-2 text-xs text-ink-soft hover:text-ink"
            >
              import
            </button>
            <input ref={screenshotInputRef} type="file" accept="image/*" onChange={handleImportScreenshot} className="hidden" />
            <button
              onClick={() => screenshotInputRef.current?.click()}
              disabled={importingScreenshot}
              className="rounded-lg border border-line px-3 py-2 text-xs text-ink-soft hover:text-ink disabled:opacity-50"
            >
              {importingScreenshot ? 'reading screenshot…' : 'import screenshot'}
            </button>
            {songs.length > 0 && (
              <button
                onClick={handleExportAll}
                className="rounded-lg border border-line px-3 py-2 text-xs text-ink-soft hover:text-ink"
              >
                export all
              </button>
            )}
            <button onClick={handleAdd} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              add song
            </button>
          </div>
        </div>
        {importError && <p className="mb-4 text-xs text-warn">{importError}</p>}

        {songs.length > 0 && (
          <div className="mb-6 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="search title, artist, notes…"
                className="w-full max-w-xs rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-ink outline-none placeholder-ink-faint focus:border-accent-dim sm:w-auto"
              />
              <label className="flex items-center gap-1.5 text-xs text-ink-faint">
                sort
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="rounded border border-line bg-panel px-1.5 py-1 text-ink-soft outline-none"
                >
                  {(Object.keys(SORT_LABEL) as SortMode[]).map((m) => (
                    <option key={m} value={m}>
                      {SORT_LABEL[m]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {STATUS_FILTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full border px-2.5 py-1 ${
                    statusFilter === s ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
              {collections.length > 0 && (
                <>
                  <span className="mx-1 text-ink-faint">·</span>
                  <button
                    onClick={() => setCollectionFilter('all')}
                    className={`rounded-full border px-2.5 py-1 ${
                      collectionFilter === 'all' ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                    }`}
                  >
                    all collections
                  </button>
                  {collections.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCollectionFilter(c.id)}
                      className={`rounded-full border px-2.5 py-1 ${
                        collectionFilter === c.id ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        )}

        {loading && <p className="text-sm text-ink-faint">loading…</p>}

        {!loading && songs.length === 0 && (
          <div className="rounded-xl border border-line bg-panel py-16 text-center">
            <p className="mb-2 text-ink">no songs yet.</p>
            <p className="mb-6 text-sm text-ink-faint">add your first one and start building your repertoire.</p>
            <button onClick={handleAdd} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              add song
            </button>
          </div>
        )}

        {!loading && songs.length > 0 && visibleSongs.length === 0 && (
          <p className="py-16 text-center text-sm text-ink-faint">no songs match that search or filter.</p>
        )}

        {visibleSongs.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {visibleSongs.map((song: Song) => (
              <div
                key={song.id}
                draggable={sortMode === 'custom'}
                onDragStart={() => setDraggedId(song.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(song.id)}
                className={`group relative rounded-xl border border-line bg-panel p-4 hover:border-accent-dim ${
                  sortMode === 'custom' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                <button onClick={() => navigate(`/song/${song.id}`)} className="block w-full text-left">
                  <p className="truncate text-sm font-medium text-ink">{song.title || 'untitled song'}</p>
                  <p className="truncate text-xs text-ink-faint">{song.artist || 'unknown artist'}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="inline-block rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft">{song.status}</span>
                    {song.lastPracticedAt && <span className="text-[11px] text-ink-faint">practiced {formatDate(song.lastPracticedAt)}</span>}
                  </div>
                </button>
                <button
                  onClick={() => setDeletingSong(song)}
                  className="absolute right-3 top-3 hidden text-xs text-ink-faint hover:text-warn group-hover:block"
                >
                  delete
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {deletingSong && (
        <ConfirmDialog
          message={`delete "${deletingSong.title || 'untitled song'}"? this can't be undone.`}
          onConfirm={() => {
            removeSong(deletingSong.id);
            setDeletingSong(null);
          }}
          onCancel={() => setDeletingSong(null)}
        />
      )}
    </div>
  );
}
