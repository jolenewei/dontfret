import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Song, VoiceMemo } from '../../types';
import { getSignedUrl } from '../../lib/voiceMemos';
import { formatDate } from '../../lib/formatDate';
import { Turntable } from './Turntable';

interface Track {
  memo: VoiceMemo;
  label: string;
  song: Song;
}

function time(seconds: number) {
  if (!Number.isFinite(seconds)) return '–:––';
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function RecordPlayer({ songs, loading }: { songs: Song[]; loading: boolean }) {
  const [open, setOpen] = useState(false);
  const hasMemos = songs.some(song => song.voiceMemos.length > 0);

  return (
    <>
      <button className="player-launch" aria-label="listen to your recordings" aria-haspopup="dialog"
        data-empty={!hasMemos} onClick={() => setOpen(true)}>
        <span className="player-caption">listen to your recordings</span>
        <svg aria-hidden="true" viewBox="0 0 64 68" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
          <g transform="rotate(-9 32 30)">
            <path d="M9 35C7 16 16 7 30 6C47 4 56 17 55 34M12 29Q11 11 30 9Q50 7 52 29" />
            <path d="M16 29C5 27 4 41 9 48Q12 52 18 50M48 29C58 28 60 42 54 48Q52 51 46 50" />
            <path fill="currentColor" d="M14 29Q14 26 19 27Q22 27 23 45Q24 51 19 52Q15 53 15 46ZM50 29Q49 25 45 27Q42 28 41 46Q41 52 46 52Q49 52 49 45Z" />
            <path d="M46 52C43 60 56 56 55 64" strokeWidth="2" />
          </g>
        </svg>
      </button>
      {open && <PlayerModal songs={songs} loading={loading} close={() => setOpen(false)} />}
    </>
  );
}

function PlayerModal({ songs, loading, close }: { songs: Song[]; loading: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const groups = songs.filter(s => s.voiceMemos.length).sort((a, b) => a.title.localeCompare(b.title))
    .map(song => ({
      song,
      tracks: song.voiceMemos.map((memo, i) => ({ song, memo, label: memo.label?.trim() || `memo ${i + 1}` })),
    }));
  const tracks = groups.flatMap(group => group.tracks);
  const [selected, setSelected] = useState('');
  const index = Math.max(0, tracks.findIndex(t => t.memo.id === selected));
  const current = tracks[index];
  const audio = useRef<HTMLAudioElement>(null);
  const request = useRef(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle');
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const playing = status === 'playing';

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const player = audio.current!;
    panel.showModal();
    return () => {
      player.pause();
      player.removeAttribute('src');
      player.load();
      panel.close();
    };
  }, []);

  async function play(track: Track) {
    const player = audio.current!;
    const token = ++request.current;
    const resume = selected === track.memo.id && player.hasAttribute('src') && status !== 'error';
    setSelected(track.memo.id);
    setStatus('loading');
    try {
      if (!resume) {
        player.pause();
        player.removeAttribute('src');
        player.load();
        setPosition(0);
        setDuration(0);
        const url = await getSignedUrl(track.memo.url);
        if (request.current !== token || !player.isConnected) return;
        player.src = url;
      }
      await player.play();
    } catch (error) {
      if (request.current !== token || !player.isConnected) return;
      // Some browsers require another tap after the signed URL arrives.
      setStatus(error instanceof DOMException && error.name === 'NotAllowedError' ? 'paused' : 'error');
    }
  }

  function toggle(track: Track) {
    if (track.memo.id === selected && playing) audio.current?.pause();
    else void play(track);
  }

  return (
    <dialog ref={dialog} aria-labelledby="player-title" onCancel={close}
      onClick={e => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
      }}
      className="player-modal fixed inset-0 m-auto max-h-none max-w-none overflow-auto rounded-3xl bg-white text-ink shadow-xl backdrop:bg-black/25">
      <audio ref={audio}
        onPlaying={() => setStatus('playing')}
        onPause={e => { if (e.currentTarget.paused) setStatus(s => s === 'playing' ? 'paused' : s); }}
        onWaiting={() => setStatus('loading')}
        onTimeUpdate={e => setPosition(e.currentTarget.currentTime)}
        onDurationChange={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onError={e => { if (e.currentTarget.hasAttribute('src')) setStatus('error'); }}
        onEnded={() => {
          if (index + 1 < tracks.length) void play(tracks[index + 1]);
          else setStatus('paused');
        }} />
      <div className="flex h-full flex-col gap-3 p-5 md:gap-6 md:p-9">
        <div className="flex items-center justify-between">
          <h2 id="player-title" className="font-display text-3xl md:text-4xl">record player</h2>
          <button onClick={close} className="size-9 rounded-full text-2xl hover:bg-accent-soft" aria-label="close record player">×</button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row md:gap-12">
          <div className="mx-auto flex w-full max-w-sm shrink-0 flex-col justify-center md:w-[45%]">
            <Turntable playing={playing} />
            {current ? (
              <>
                <div className="text-center" aria-live="polite">
                  <p className="truncate font-display text-3xl md:text-4xl">{current.song.title || 'untitled song'}</p>
                  <p className="truncate text-sm text-ink-soft">{current.label}</p>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs tabular-nums text-ink-soft">
                  <span>{time(position)}</span>
                  <input type="range" aria-label="recording position" min={0} max={duration || 1} step="0.1"
                    disabled={!duration} value={Math.min(duration, position)}
                    onChange={e => { audio.current!.currentTime = Number(e.target.value); }}
                    className="min-w-0 flex-1 cursor-pointer accent-accent" />
                  <span>{time(duration || current.memo.durationSeconds)}</span>
                </div>
                <div className="my-3 flex items-center justify-center gap-5">
                  <button disabled={!index} onClick={() => play(tracks[index - 1])} aria-label="previous recording" className="size-10 disabled:opacity-25">
                    <Skip />
                  </button>
                  <button className="grid size-12 place-items-center rounded-full border border-accent text-accent hover:bg-accent-soft"
                    aria-label={playing ? 'pause recording' : 'play recording'} onClick={() => toggle(current)}>
                    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                      <path d={playing ? 'M7 5H10V19H7ZM15 5H18V19H15Z' : 'M6 4Q14 8 20 12L6 20Z'} />
                    </svg>
                  </button>
                  <button disabled={index === tracks.length - 1} onClick={() => play(tracks[index + 1])} aria-label="next recording" className="size-10 rotate-180 disabled:opacity-25">
                    <Skip />
                  </button>
                </div>
                {status === 'error' && <p role="alert" className="text-center text-sm text-danger">couldn’t load this recording. tap play to retry.</p>}
              </>
            ) : (
              <div className="mx-auto max-w-64 text-center">
                <p className="font-display text-2xl">{loading ? 'loading recordings…' : 'no recordings yet'}</p>
                {!loading && <p className="mt-2 text-sm leading-relaxed text-ink-soft">Open a song and record or import a voice memo. It’ll appear here.</p>}
              </div>
            )}
          </div>
          {current && (
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pb-3 md:pr-3">
              <div className="mb-3 text-sm text-ink-faint">{tracks.length} {tracks.length === 1 ? 'recording' : 'recordings'} · by song</div>
              {groups.map(({ song, tracks: items }) => (
                <section key={song.id} className="mb-4">
                  <Link to={`/song/${song.id}`} className="block truncate font-display text-2xl hover:text-accent">{song.title || 'untitled song'} ↗</Link>
                  {items.map(track => {
                    const active = current.memo.id === track.memo.id;
                    return (
                      <button key={track.memo.id} aria-current={active} onClick={() => toggle(track)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm hover:bg-panel-2 aria-[current=true]:bg-accent-soft aria-[current=true]:text-accent">
                        <span aria-hidden="true" className="w-4">{active && playing ? 'Ⅱ' : active && status === 'loading' ? '…' : '▷'}</span>
                        <span className="flex-1 truncate">{track.label}</span>
                        {track.memo.createdAt && <span className="text-xs text-ink-faint">{formatDate(track.memo.createdAt)}</span>}
                        <span className="text-xs tabular-nums">{time(track.memo.durationSeconds)}</span>
                      </button>
                    );
                  })}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Skip() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" className="mx-auto">
      <path d="M4 3v14M16 4L6 10l10 6Z" />
    </svg>
  );
}
