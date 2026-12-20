import { LibraryPicker } from '../components/LibraryPicker';
import { RecordDisc } from '../components/RecordDisc';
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
import { FretMark } from '../components/FretMark';
import { STATUS_LABELS } from '../lib/songStatus';
import type { Song, SongStatus } from '../types';

const STATUS_FILTERS: (SongStatus | 'all')[] = ['all', 'wishlist', 'learning', 'solid'];
const STATUS_ORDER: Record<SongStatus, number> = { wishlist: 0, learning: 1, solid: 2 };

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
  const [importingImage, setImportingImage] = useState(false);
  const [deletingSong, setDeletingSong] = useState<Song | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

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

  async function handleImportImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportingImage(true);
    try {
      await landImportedSong(await importScreenshotViaOCR(file));
    } catch {
      setImportError("couldn't read that image — try a clearer image, or use “import song file” instead.");
    } finally {
      setImportingImage(false);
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
      <header className="sm:sticky sm:top-0 z-10 flex items-center justify-between gap-3 bg-panel/90 px-4 py-3.5 backdrop-blur sm:px-6">
        <div className="flex shrink-0 items-center gap-2">
          <FretMark size={29} className="text-accent" />
          <span className="font-display text-3xl font-bold text-ink">don't fret</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M8 7C8 1 16 2 16 7S8 13 8 7ZM4 21C4 12 20 11 20 21Q12 22 4 21Z" />
          </svg>
          <span className="hidden truncate text-xs text-ink-soft sm:block">{user?.email}</span>
          <button
            onClick={() => signOut()}
            className="shrink-0 sm:pl-3 py-1.5 text-xs text-ink-soft hover:text-danger"
          >
            sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="font-display text-4xl sm:text-5xl">your songs</h1>
          <button onClick={handleAdd} className="pen-action px-4 py-1 font-display text-xl md:order-last">+ add song</button>
          <div className="flex w-full flex-wrap items-center gap-x-4 text-xs text-ink-soft sm:gap-x-6 md:ml-auto md:w-auto">
            <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImportImage} className="hidden" />
            <button
              className="flex items-center gap-1.5 py-2 hover:text-ink disabled:opacity-60"
              title="Read lyrics and chords from a photo or screenshot"
              disabled={importingImage}
              onClick={() => imageInputRef.current?.click()}
            >
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="9" cy="9" r="1.5" />
                <path d="m4 18 5-5 3 3 5-6 4 5" />
              </svg>
              <span aria-live="polite">{importingImage ? 'reading image…' : 'import from image'}</span>
            </button>
            <input ref={fileInputRef} type="file" accept=".cho,.crd,.pro,.txt" onChange={handleImportFile} className="hidden" />
            <button className="py-2 hover:text-ink" title="Open a ChordPro file (.cho, .crd, .pro or .txt)" onClick={() => fileInputRef.current?.click()}>
              import song file
            </button>
            {songs.length > 0 && (
              <button className="ml-auto flex items-center gap-1 py-2 hover:text-ink" title="Download all songs as one ChordPro file" onClick={handleExportAll}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
                </svg>
                export all
              </button>
            )}
          </div>
        </div>
        {importError && <p className="mb-4 text-xs text-info">{importError}</p>}

        {songs.length > 0 && (
          <div className="mb-8 flex sm:mb-12 flex-wrap items-center justify-between gap-4">
            <div className="flex w-full items-center gap-3 md:order-last md:w-auto">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
                type="search" aria-label="search songs" placeholder="search songs…"
                className="min-w-0 flex-1 w-36 rounded-md px-2 py-2 text-sm text-ink outline-none placeholder-ink-faint sm:w-auto"
              />
              <div className="flex items-center text-xs text-ink-faint">
                sort
                <LibraryPicker
                  label="sort"
                  value={sortMode}
                  options={(Object.keys(SORT_LABEL) as SortMode[]).map(id => ({ id, name: SORT_LABEL[id] }))}
                  onChange={setSortMode}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 text-[13px] sm:gap-x-6">
              {STATUS_FILTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  aria-pressed={statusFilter === s}
                  className="status-tab"
                >
                  {s === 'all' ? 'all' : STATUS_LABELS[s]}
                </button>
              ))}
              {collections.length > 0 && (
                <LibraryPicker
                  label="collection"
                  value={collectionFilter}
                  options={[{ id: 'all', name: 'all collections' }, ...collections]}
                  onChange={setCollectionFilter}
                />
              )}
            </div>
          </div>
        )}

        {loading && <p className="text-sm text-ink-faint">loading…</p>}

        {!loading && songs.length === 0 && (
          <p className="mb-3 text-sm text-ink-faint">add your first song to start building your repertoire.</p>
        )}

        {!loading && songs.length > 0 && visibleSongs.length === 0 && (
          <p className="py-16 text-center text-sm text-ink-faint">no songs match that search or filter.</p>
        )}

        {!loading && (songs.length === 0 || visibleSongs.length > 0) && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4">
            {visibleSongs.map((song: Song) => (
              <div
                key={song.id}
                draggable={sortMode === 'custom'}
                onDragStart={() => setDraggedId(song.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(song.id)}
                className={`group relative min-w-0 ${
                  sortMode === 'custom' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                <button onClick={() => navigate(`/song/${song.id}`, { viewTransition: true })} className="disc-button block w-full text-center">
                  <RecordDisc id={song.id} />
                  <p className="mt-3 truncate font-display text-2xl text-ink">{song.title || 'untitled song'}</p>
                  <p className="truncate text-xs text-ink-faint">{song.artist || 'unknown artist'}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    <span className="text-[11px] text-ink-faint">{STATUS_LABELS[song.status]}</span>
                    {song.lastPracticedAt && <span className="text-[11px] text-ink-faint">practiced {formatDate(song.lastPracticedAt)}</span>}
                  </div>
                </button>
                <button
                  aria-label={`delete ${song.title || "untitled song"}`}
                  onClick={() => setDeletingSong(song)}
                  className="absolute -right-2 -top-3 rounded-full bg-white p-2 text-xs text-ink-faint hover:text-danger pointer-fine:opacity-0 group-hover:opacity-100 focus:opacity-100"
                >
                  ×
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
