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
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-panel/90 px-4 py-3.5 backdrop-blur sm:px-6">
        <div className="flex shrink-0 items-center gap-2">
          <FretMark size={28} className="text-accent" />
          <span className="font-display text-xl font-bold text-ink">don't fret</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden min-w-0 items-center gap-2 rounded-full border border-line bg-panel-2 py-1 pl-1 pr-3 sm:flex">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white">
              {(user?.email ?? '?')[0]?.toUpperCase()}
            </div>
            <span className="truncate text-xs text-ink-soft">{user?.email}</span>
          </div>
          <button
            onClick={() => signOut()}
            className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs text-ink-soft hover:border-danger hover:text-danger"
          >
            sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-faint">library</div>
            <h1 className="font-display text-3xl font-bold text-ink">your songs</h1>
          </div>
          <div className="flex items-center gap-2">
            <input ref={fileInputRef} type="file" accept=".cho,.crd,.pro,.txt" onChange={handleImportFile} className="hidden" />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="import a ChordPro file (.cho, .crd, .pro, .txt)"
              className="rounded-xl border border-line px-3 py-2 text-xs text-ink-soft hover:border-accent-dim hover:text-ink"
            >
              import file
            </button>
            <input ref={screenshotInputRef} type="file" accept="image/*" onChange={handleImportScreenshot} className="hidden" />
            <button
              onClick={() => screenshotInputRef.current?.click()}
              disabled={importingScreenshot}
              title="scan a photo of lyrics/chords with OCR"
              className="rounded-xl border border-line px-3 py-2 text-xs text-ink-soft hover:border-accent-dim hover:text-ink disabled:opacity-50"
            >
              {importingScreenshot ? 'reading screenshot…' : 'scan a screenshot'}
            </button>
            {songs.length > 0 && (
              <button
                onClick={handleExportAll}
                className="rounded-xl border border-line px-3 py-2 text-xs text-ink-soft hover:border-accent-dim hover:text-ink"
              >
                export all
              </button>
            )}
          </div>
        </div>
        {importError && <p className="mb-4 text-xs text-info">{importError}</p>}

        {songs.length > 0 && (
          <div className="mb-8 space-y-4 rounded-2xl border border-line bg-panel p-4">
            <div className="flex flex-wrap items-center gap-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="search title, artist, notes…"
                className="w-full max-w-xs rounded-xl border border-line bg-panel-2 px-3 py-2 text-sm text-ink outline-none placeholder-ink-faint focus:border-accent-dim sm:w-auto"
              />
              <label className="flex items-center gap-2 text-xs text-ink-faint">
                sort
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-ink-soft outline-none"
                >
                  {(Object.keys(SORT_LABEL) as SortMode[]).map((m) => (
                    <option key={m} value={m}>
                      {SORT_LABEL[m]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {STATUS_FILTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full border px-3 py-1.5 ${
                    statusFilter === s ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                  }`}
                >
                  {s === 'all' ? 'all' : STATUS_LABELS[s]}
                </button>
              ))}
              {collections.length > 0 && (
                <>
                  <span className="mx-1.5 text-ink-faint">·</span>
                  <button
                    onClick={() => setCollectionFilter('all')}
                    className={`rounded-full border px-3 py-1.5 ${
                      collectionFilter === 'all' ? 'border-accent-dim text-accent' : 'border-line text-ink-soft hover:text-ink'
                    }`}
                  >
                    all collections
                  </button>
                  {collections.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCollectionFilter(c.id)}
                      className={`rounded-full border px-3 py-1.5 ${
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
          <p className="mb-3 text-sm text-ink-faint">add your first song to start building your repertoire.</p>
        )}

        {!loading && songs.length > 0 && visibleSongs.length === 0 && (
          <p className="py-16 text-center text-sm text-ink-faint">no songs match that search or filter.</p>
        )}

        {!loading && (songs.length === 0 || visibleSongs.length > 0) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            <button
              onClick={handleAdd}
              className="flex min-h-[104px] items-center justify-center rounded-2xl border-2 border-dashed border-line bg-panel/40 text-sm text-ink-faint hover:border-accent-dim hover:text-accent"
            >
              + add song
            </button>
            {visibleSongs.map((song: Song) => (
              <div
                key={song.id}
                draggable={sortMode === 'custom'}
                onDragStart={() => setDraggedId(song.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(song.id)}
                className={`group relative rounded-2xl border border-line bg-panel p-4 hover:border-accent-dim ${
                  sortMode === 'custom' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                <button onClick={() => navigate(`/song/${song.id}`)} className="block w-full text-left">
                  <p className="truncate text-sm font-medium text-ink">{song.title || 'untitled song'}</p>
                  <p className="truncate text-xs text-ink-faint">{song.artist || 'unknown artist'}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="inline-block rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft">{STATUS_LABELS[song.status]}</span>
                    {song.lastPracticedAt && <span className="text-[11px] text-ink-faint">practiced {formatDate(song.lastPracticedAt)}</span>}
                  </div>
                </button>
                <button
                  onClick={() => setDeletingSong(song)}
                  className="absolute right-3 top-3 hidden text-xs text-ink-faint hover:text-danger group-hover:block"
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
