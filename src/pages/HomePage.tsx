import { RecordPlayer } from '../components/library/RecordPlayer';
import { LibraryPicker } from '../components/LibraryPicker';
import { RecordDisc } from '../components/RecordDisc';
import { useEffect, useRef, useState } from 'react';
import { FolderDialog } from '../components/library/FolderDialog';
import { Organizer } from '../components/library/Organizer';
import { RecordFolder } from '../components/library/RecordFolder';
import { FAVORITES, folderOrder, libraryFolders } from '../lib/collections';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import type { Collection, Song, SongStatus } from '../types';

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
  const { collections, fetchCollections, addCollection, removeCollection, renameCollection, reorderCollection } = useCollectionStore();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SongStatus | 'all'>('all');
  const [params, setParams] = useSearchParams();
  const [sortMode, setSortMode] = useState<SortMode>('created');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importingImage, setImportingImage] = useState(false);
  const [deletingSong, setDeletingSong] = useState<Song | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const folders = libraryFolders(collections);
  const favorites = folders[0];
  const folderKey = params.get('collection');
  const folder = folderKey === FAVORITES ? favorites : folders.find(c => c.id === folderKey);
  const browsing = !folder && params.get('tab') === 'collections';
  const organizing = params.has('organize');
  const destination = params.get('organize');
  const target = destination === FAVORITES ? favorites : folders.find(c => c.id === destination);
  const [selection, setSelection] = useState<string[]>([]);
  const [editing, setEditing] = useState<Collection | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Collection | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const counts = new Map<string, number>();
  for (const song of songs) {
    for (const id of song.collectionIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    fetchSongs();
    fetchCollections().then(() => setLoaded(true)).catch(() => setFailure('couldn’t load collections. please reload.'));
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

  function show(view: 'songs' | 'collections', current?: Collection) {
    const next = new URLSearchParams();
    if (view === 'collections') next.set('tab', view);
    if (current) next.set('collection', current.id === favorites.id ? FAVORITES : current.id);
    setParams(next);
    setNotice('');
    setSelection([]);
    setSearch('');
    setStatusFilter('all');
    setFailure('');
    window.scrollTo(0, 0);
  }

  function organize(destination?: Collection) {
    setParams({ organize: destination === favorites ? FAVORITES : destination?.id ?? '' });
    setSelection([]);
    setNotice('');
    window.scrollTo(0, 0);
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await action();
    } catch {
      setFailure('couldn’t finish saving. check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function changeMembership(destination: Collection, ids: string[], remove = false) {
    if (!ids.length) {
      setNotice('select a song first');
      return;
    }
    const chosen = destination.id === FAVORITES ? await addCollection(FAVORITES) : destination;
    const changed = songs.filter(song => ids.includes(song.id) && song.collectionIds.includes(chosen.id) === remove);
    const results = await Promise.allSettled(changed.map(song => editSong(song.id, {
      collectionIds: remove ? song.collectionIds.filter(id => id !== chosen.id) : [...song.collectionIds, chosen.id],
    })));
    if (results.some(result => result.status === 'rejected')) throw new Error('membership update failed');
    setSelection([]);
    setNotice(changed.length
      ? `${changed.length} ${changed.length === 1 ? 'song' : 'songs'} ${remove ? 'removed from' : 'added to'} ${chosen.name}`
      : `already in ${chosen.name}`);
  }

  const query = search.trim().toLowerCase();
  const order = new Map(folder ? folderOrder(folder).map((id, index) => [id, index]) : []);
  const tracks = songs.filter(song => !folder || song.collectionIds.includes(folder.id));
  if (folder) {
    tracks.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  } else {
    switch (sortMode) {
      case 'created': tracks.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); break;
      case 'alpha': tracks.sort((a, b) => a.title.localeCompare(b.title)); break;
      case 'artist': tracks.sort((a, b) => (a.artist ?? '').localeCompare(b.artist ?? '')); break;
      case 'status': tracks.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]); break;
      case 'custom': tracks.sort((a, b) => a.sortIndex - b.sortIndex); break;
    }
  }
  const visibleSongs = tracks.filter(s =>
    (folder || statusFilter === 'all' || statusFilter === s.status) &&
    (!query || `${s.title} ${s.artist ?? ''} ${s.notes}`.toLowerCase().includes(query))
  );
  const canReorder = !organizing && !query && (!!folder || (sortMode === 'custom' && statusFilter === 'all'));

  function reorder(from: string, to: string) {
    if (!canReorder || !from || !to || from === to) return;
    const ids = tracks.map(s => s.id);
    const start = ids.indexOf(from);
    const end = ids.indexOf(to);
    if (start < 0 || end < 0) return;
    ids.splice(start, 1);
    ids.splice(end, 0, from);
    void run(async () => {
      if (folder) await reorderCollection(folder, ids);
      else await Promise.all(ids.map((id, sortIndex) => editSong(id, { sortIndex })));
    });
  }

  function selectSong(id: string) {
    setSelection(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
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

      <main className="mx-auto max-w-5xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10">
        {folder && (
          <button className="mb-3 text-sm text-ink-soft hover:text-accent" onClick={() => show('collections')}>← collections</button>
        )}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="font-display text-4xl wrap-anywhere sm:text-5xl">{folder?.name ?? 'your library'}</h1>
          {folder ? (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              {folder !== favorites && <>
                <button onClick={() => setEditing(folder)}>rename</button>
                <button className="text-ink-soft hover:text-danger" onClick={() => setDeleting(folder)}>delete collection</button>
              </>}
              <button className="pen-action px-4 py-1 font-display text-xl" onClick={() => organize(folder)}>+ add songs</button>
            </div>
          ) : browsing ? (
            <button disabled={!loaded} onClick={() => setEditing('new')} className="pen-action px-4 py-1 font-display text-xl">+ collection</button>
          ) : organizing ? (
            <button className="pen-action px-4 py-1 font-display text-xl" onClick={() => target ? show('collections', target) : show('songs')}>done</button>
          ) : (
            <>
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
            </>
          )}
        </div>
        {importError && <p className="mb-4 text-xs text-info">{importError}</p>}
        {!folder && !organizing && (
          <nav aria-label="library" className="mb-6 flex flex-wrap items-center gap-x-3 sm:gap-x-6">
            <button className="status-tab font-display text-2xl" aria-pressed={!browsing} onClick={() => show('songs')}>songs</button>
            <button className="status-tab font-display text-2xl" aria-pressed={browsing} onClick={() => show('collections')}>collections</button>
            <div className="ml-auto">
              <RecordPlayer songs={songs} loading={loading} />
            </div>
            <button disabled={!loaded} className="py-2 text-sm text-accent" onClick={() => organize()}>organize</button>
          </nav>
        )}
        {failure && <p role="alert" className="mb-4 text-sm text-danger">{failure}</p>}
        {notice && <p role="status" className="pointer-events-none fixed bottom-24 left-1/2 z-30 w-max max-w-[92vw] -translate-x-1/2 rounded-xl bg-accent-soft px-4 py-2 text-center text-sm wrap-anywhere text-accent shadow-sm md:bottom-6">{notice}</p>}
        {browsing ? (
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {folders.map(c => (
              <button key={c.id} disabled={!loaded} className="folder-button min-w-0 rounded-xl" onClick={() => show('collections', c)}>
                <RecordFolder favorite={c === favorites} />
                <div className="mt-2 truncate font-display text-2xl">{c.name}</div>
                <span className="text-xs text-ink-faint">{counts.get(c.id) ?? 0} {counts.get(c.id) === 1 ? 'song' : 'songs'}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            {organizing && (
              <div className={`mb-5 flex items-center gap-4 text-sm text-ink-soft ${target ? 'sticky top-0 z-10 bg-white py-3 sm:top-16' : ''}`}>
                {target ? <span className="min-w-0 flex-1 truncate">{selection.length ? `${selection.length} ${selection.length === 1 ? 'song' : 'songs'}` : 'choose songs'} for <strong>{target.name}</strong></span> : (
                  <span>select songs<span className="hidden md:inline"> or drag them into a collection</span><span className="md:hidden"> to add to a collection</span></span>
                )}
                {target && <button className="pen-action shrink-0 px-3 py-1 disabled:opacity-50" disabled={!selection.length || busy}
                  onClick={() => run(async () => { await changeMembership(target, selection); show('collections', target); })}>add selected</button>}
              </div>
            )}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              {folder ? (
                <span className="text-xs text-ink-soft">{tracks.length} {tracks.length === 1 ? 'song' : 'songs'}{tracks.length > 1 && canReorder && <>
                    <span className="pointer-coarse:hidden"> · drag to reorder</span>
                    <span className="hidden pointer-coarse:inline"> · use arrows to reorder</span>
                  </>}</span>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 text-[13px] sm:gap-x-6">
                  {STATUS_FILTERS.map(s => (
                    <button key={s} onClick={() => setStatusFilter(s)} aria-pressed={statusFilter === s} className="status-tab">
                      {s === 'all' ? 'all' : STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex w-full items-center gap-3 md:w-auto">
                <input value={search} onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
                  type="search" aria-label="search songs" placeholder="search songs…"
                  className="min-w-0 flex-1 w-36 rounded-md px-2 py-2 text-sm text-ink outline-none placeholder-ink-faint sm:w-auto" />
                {!folder && <div className="flex items-center text-xs text-ink-faint">
                  sort
                  <LibraryPicker label="sort" value={sortMode}
                    options={(Object.keys(SORT_LABEL) as SortMode[]).map(id => ({ id, name: SORT_LABEL[id] }))}
                    onChange={setSortMode} />
                </div>}
              </div>
            </div>
            <div className={organizing ? 'flex gap-6 pb-24' : ''}>
              {organizing && !target && (
                <Organizer folders={folders} counts={counts} selected={selection.length} dragging={!!draggedId} busy={busy}
                  onClear={() => setSelection([])} onCreate={() => setEditing('new')}
                  onAdd={(c, dropped) => {
                    const ids = dropped && draggedId && !selection.includes(draggedId) ? [draggedId] : selection;
                    setDraggedId(null);
                    void run(() => changeMembership(c, ids));
                  }} />
              )}
              <div key={folder?.id ?? 'songs'} className={`min-w-0 flex-1 ${folder ? 'folder-tracks' : ''}`}>
                {loading && <p className="text-sm text-ink-faint">loading…</p>}
                {!loading && !visibleSongs.length && (
                  <p className="py-12 text-center text-sm text-ink-faint">
                    {!songs.length ? 'add your first song to start building your repertoire.' : !tracks.length ? 'this collection is empty. choose + add songs to fill it.' : 'no songs match that search or filter.'}
                  </p>
                )}
                <div className={`grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 ${organizing && !target ? '' : 'lg:grid-cols-4'}`}>
                  {visibleSongs.map((song, i) => {
                    const selected = selection.includes(song.id);
                    const member = target && song.collectionIds.includes(target.id);
                    const title = song.title || 'untitled song';
                    return (
                      <div key={song.id} draggable={!busy && !member && (canReorder || (organizing && !target))}
                        onDragStart={e => {
                          e.dataTransfer.setData('text/plain', song.id);
                          e.dataTransfer.effectAllowed = organizing ? 'copy' : 'move';
                          setDraggedId(song.id);
                        }}
                        onDragEnd={() => setDraggedId(null)}
                        onDragOver={e => { if (canReorder && draggedId) e.preventDefault(); }}
                        onDrop={e => { e.preventDefault(); reorder(draggedId ?? '', song.id); setDraggedId(null); }}
                        className={`group relative min-w-0 rounded-2xl py-2 ${selected ? 'bg-accent-soft ring-1 ring-accent-dim' : ''}`}>
                        <button disabled={!!member || (organizing && busy)} aria-pressed={organizing ? selected : undefined}
                          onClick={(event) => {
                            if (organizing) return selectSong(song.id);
                            const disc = event.currentTarget.querySelector('svg.record');
                            const rect = disc?.getBoundingClientRect();
                            const origin = disc && rect ? {
                              x: rect.left + rect.width / 2,
                              y: rect.top + rect.height / 2,
                              size: disc.clientWidth,
                            } : undefined;
                            navigate(`/song/${song.id}`, { state: { folder: folderKey, origin } });
                          }}
                          className="disc-button block w-full text-center disabled:opacity-50">
                          <RecordDisc id={song.id} />
                          <p className="mt-3 truncate font-display text-2xl text-ink">{title}</p>
                          <p className="truncate text-xs text-ink-faint">{song.artist || 'unknown artist'}</p>
                          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-ink-faint">
                            <span>{member ? 'already added' : STATUS_LABELS[song.status]}</span>
                            {song.lastPracticedAt && <span>practiced {formatDate(song.lastPracticedAt)}</span>}
                          </div>
                        </button>
                        {organizing ? (
                          <span aria-hidden="true" className={`pointer-events-none absolute top-1 right-1 grid size-5 place-items-center rounded-full border border-accent-dim text-sm ${selected ? 'bg-accent text-white' : 'bg-white text-accent'}`}>{selected || member ? '✓' : ''}</span>
                        ) : (
                          <>
                            <button
                              aria-label={folder ? `remove ${title} from collection` : `delete ${title}`}
                              title={folder ? 'remove from collection' : 'delete song'}
                              onClick={() => folder ? run(() => changeMembership(folder, [song.id], true)) : setDeletingSong(song)}
                              className="absolute -right-2 -top-3 rounded-full bg-white p-2 text-sm text-ink-faint hover:text-danger pointer-fine:opacity-0 group-hover:opacity-100 focus:opacity-100">×</button>
                            {folder && canReorder && tracks.length > 1 && (
                              <div className="mt-1 flex justify-center gap-4 text-accent pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                                <button disabled={busy || !i} aria-label={`move ${title} earlier`} className="px-2 disabled:opacity-25" onClick={() => reorder(song.id, tracks[i-1].id)}>←</button>
                                <button disabled={busy || i === tracks.length-1} aria-label={`move ${title} later`} className="px-2 disabled:opacity-25" onClick={() => reorder(song.id, tracks[i+1].id)}>→</button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {editing && (
        <FolderDialog folders={folders} editing={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)}
          onSave={async name => {
            if (editing !== 'new') await renameCollection(editing.id, name);
            else {
              const created = await addCollection(name);
              if (organizing && selection.length) await run(() => changeMembership(created, selection));
              else if (!organizing) show('collections', created);
            }
          }} />
      )}
      {deleting && (
        <ConfirmDialog message={`delete “${deleting.name}”? all songs will stay in your library.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            setDeleting(null);
            void run(async () => {
              const members = songs.filter(song => song.collectionIds.includes(deleting.id));
              if (members.length) await changeMembership(deleting, members.map(s => s.id), true);
              await removeCollection(deleting.id);
              show('collections');
            });
          }} />
      )}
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
