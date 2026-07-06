import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getSharedSong } from '../lib/sharing';
import { useAuth } from '../lib/auth';
import { useSongStore } from '../store/useSongStore';
import { usePickingPatternStore } from '../store/usePickingPatternStore';
import { PlaySongView } from '../components/play/PlaySongView';
import { ChordPopover } from '../components/chords/ChordPopover';
import { resolveVoicing } from '../lib/chordEngine/resolve';
import { transposeChordName } from '../lib/chordEngine/chordName';
import type { LyricBlock, Song } from '../types';
import type { ChordTarget } from '../types/chordTarget';

const SUPPORT_EMAIL = 'jaden.wei2003@gmail.com';

export function SharedSongPage() {
  const { token } = useParams<{ token: string }>();
  const { user } = useAuth();
  const { addSong } = useSongStore();
  const { patterns, fetchPatterns } = usePickingPatternStore();
  const navigate = useNavigate();

  const [song, setSong] = useState<Song | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [transposeOffset, setTransposeOffset] = useState(0);
  const [openPopover, setOpenPopover] = useState<(ChordTarget & { rect: DOMRect }) | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    getSharedSong(token)
      .then((s) => (s ? setSong(s) : setNotFound(true)))
      .catch(() => setNotFound(true));
    fetchPatterns();
  }, [token, fetchPatterns]);

  async function handleSaveCopy() {
    if (!song) return;
    setSaving(true);
    const copy = await addSong({
      title: song.title,
      artist: song.artist,
      tuning: song.tuning,
      capo: song.capo,
      key: song.key,
      bpm: song.bpm,
      durationSeconds: song.durationSeconds,
      blocks: song.blocks,
      customVoicings: song.customVoicings,
    });
    navigate(`/song/${copy.id}`);
  }

  if (notFound) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-bg text-sm text-ink-faint">
        <p>this link isn't valid — it may have been revoked.</p>
        <Link to="/" className="text-accent hover:underline">
          go to don't fret
        </Link>
      </div>
    );
  }

  if (!song) {
    return <div className="flex h-screen items-center justify-center bg-bg text-sm text-ink-faint">loading…</div>;
  }

  const annotations = song.shareIncludesAnnotations ? song.annotations : [];

  let openName = '';
  let openVoicing = null as ReturnType<typeof resolveVoicing> | null;
  if (openPopover) {
    const block = song.blocks.find((b) => b.id === openPopover.blockId);
    let name: string | undefined;
    if (openPopover.kind === 'lyric' && block?.type === 'lyric') {
      name = (block as LyricBlock).chords.find((c) => c.id === openPopover.chordId)?.name;
    } else if (openPopover.kind === 'bar' && block?.type === 'chordBars') {
      name = block.bars[openPopover.barIndex]?.chords[openPopover.chordIndex];
    } else if (openPopover.kind === 'picking' && block?.type === 'picking') {
      name = block.overChord ?? undefined;
    }
    if (name) {
      openName = transposeOffset ? transposeChordName(name, transposeOffset) : name;
      openVoicing = resolveVoicing(openName, { song });
    }
  }

  const reportUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('reporting a shared chart')}&body=${encodeURIComponent(
    `link: ${window.location.href}\n\nreason: `
  )}`;

  return (
    <PlaySongView
      song={song}
      blocks={song.blocks}
      annotations={annotations}
      patterns={patterns}
      transposeOffset={transposeOffset}
      onTransposeChange={setTransposeOffset}
      onChordClick={(target, rect) => setOpenPopover({ ...target, rect })}
      footer={
        <>
          <div className="flex flex-wrap items-center justify-center gap-4 border-t border-line px-4 py-3 text-xs text-ink-faint">
            <span>made with don't fret</span>
            {user ? (
              <button onClick={handleSaveCopy} disabled={saving} className="rounded-full bg-accent px-3 py-1 font-medium text-white disabled:opacity-60">
                {saving ? 'saving…' : 'save a copy'}
              </button>
            ) : (
              <Link to="/" className="rounded-full bg-accent px-3 py-1 font-medium text-white">
                sign up to save a copy
              </Link>
            )}
            <a href={reportUrl} className="hover:text-ink">
              report this chart
            </a>
          </div>
          {openPopover && openVoicing && (
            <ChordPopover
              anchorRect={openPopover.rect}
              name={openName}
              voicing={openVoicing}
              tuning={song.tuning}
              readOnly
              onRename={() => {}}
              onDelete={() => {}}
              onClose={() => setOpenPopover(null)}
              onSaveVoicing={() => {}}
            />
          )}
        </>
      }
    />
  );
}
