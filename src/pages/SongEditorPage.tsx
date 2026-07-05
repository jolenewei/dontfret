import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSongStore } from '../store/useSongStore';

// Placeholder editor shell for P1 (data persistence). The full block
// editor (metadata header, block stack, drag-to-snap chords, undo/redo)
// lands in P2 — this just proves songs read/write/delete end to end.
export function SongEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { songs, fetchSongs, editSong, removeSong } = useSongStore();
  const [loaded, setLoaded] = useState(false);

  const song = songs.find((s) => s.id === id);

  useEffect(() => {
    if (!song) {
      fetchSongs().then(() => setLoaded(true));
    } else {
      setLoaded(true);
    }
  }, [song, fetchSongs]);

  if (!loaded) {
    return <div className="flex h-screen items-center justify-center text-ink-faint text-sm">loading…</div>;
  }

  if (!song) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-ink-faint text-sm">
        <p>couldn't find that song.</p>
        <button onClick={() => navigate('/home')} className="text-accent hover:underline">
          back to your songs
        </button>
      </div>
    );
  }

  async function handleDelete() {
    if (!song) return;
    await removeSong(song.id);
    navigate('/home');
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <button onClick={() => navigate('/home')} className="text-sm text-ink-faint hover:text-ink">
          ← back
        </button>
        <button onClick={handleDelete} className="text-xs text-ink-faint hover:text-warn">
          delete song
        </button>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-10">
        <input
          value={song.title}
          onChange={(e) => editSong(song.id, { title: e.target.value })}
          placeholder="song title"
          className="mb-2 w-full border-none bg-transparent text-2xl font-bold text-ink outline-none placeholder-ink-faint"
        />
        <input
          value={song.artist ?? ''}
          onChange={(e) => editSong(song.id, { artist: e.target.value })}
          placeholder="artist"
          className="mb-8 w-full border-none bg-transparent text-sm text-ink-soft outline-none placeholder-ink-faint"
        />

        <p className="text-sm text-ink-faint">
          the block editor (lyrics, chords, tabs, picking patterns) lands in the next build phase.
        </p>
      </main>
    </div>
  );
}
