import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useSongStore } from '../store/useSongStore';

const STATUS_LABEL: Record<string, string> = {
  wishlist: 'wishlist',
  learning: 'learning',
  rusty: 'rusty',
  solid: 'solid',
};

export function HomePage() {
  const { user, signOut } = useAuth();
  const { songs, loading, fetchSongs, addSong, removeSong } = useSongStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchSongs();
  }, [fetchSongs]);

  async function handleAdd() {
    const song = await addSong();
    navigate(`/song/${song.id}`);
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="text-sm font-bold tracking-wide">
          <span className="text-accent">▚</span> don't fret
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-faint">
          <span>{user?.email}</span>
          <button onClick={() => signOut()} className="rounded-full border border-line px-3 py-1 hover:text-ink">
            sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-lg text-ink">your songs</h1>
          <button
            onClick={handleAdd}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            add song
          </button>
        </div>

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

        {songs.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {songs.map((song) => (
              <div
                key={song.id}
                className="group relative rounded-xl border border-line bg-panel p-4 hover:border-accent-dim"
              >
                <button
                  onClick={() => navigate(`/song/${song.id}`)}
                  className="block w-full text-left"
                >
                  <p className="truncate text-sm font-medium text-ink">{song.title || 'untitled song'}</p>
                  <p className="truncate text-xs text-ink-faint">{song.artist || 'unknown artist'}</p>
                  <span className="mt-3 inline-block rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-soft">
                    {STATUS_LABEL[song.status]}
                  </span>
                </button>
                <button
                  onClick={() => removeSong(song.id)}
                  className="absolute right-3 top-3 hidden text-xs text-ink-faint hover:text-warn group-hover:block"
                >
                  delete
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
