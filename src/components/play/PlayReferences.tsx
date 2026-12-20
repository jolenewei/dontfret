import { useEffect, useRef, useState } from 'react';
import type { Block, ChordVoicing, PickingPattern, Song, VoiceMemo } from '../../types';
import { transposeChordName } from '../../lib/chordEngine/chordName';
import { collectChordNames } from '../../lib/chordEngine/collect';
import { resolveVoicing } from '../../lib/chordEngine/resolve';
import { getSignedUrl } from '../../lib/voiceMemos';
import { ChordDiagram } from '../chords/ChordDiagram';
import { PickingPatternGrid } from '../editor/PickingPatternGrid';

function MemoPlayer({ memos }: { memos: VoiceMemo[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [selected, setSelected] = useState<VoiceMemo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    const player = audio.current!;
    getSignedUrl(selected.url).then(url => {
      if (cancelled) return;
      player.src = url;
      void player.play().catch(() => { /* Native controls allow manual playback. */ });
    }).catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      player.pause();
      player.removeAttribute('src');
      player.load();
    };
  }, [selected]);

  return (
    <section>
      <h2>voice memos</h2>
      {memos.map((memo, index) => (
        <button key={memo.id} aria-pressed={selected === memo}
          onClick={() => { setError(false); setSelected(selected === memo ? null : memo); }}
          className="block w-full truncate py-2 text-left text-sm hover:text-accent aria-pressed:text-accent">
          {selected === memo ? '−' : '▷'} {memo.label || `memo ${index + 1}`}
        </button>
      ))}
      {selected && <audio ref={audio} controls className="w-full" onError={() => setError(true)} />}
      {error && <p role="alert" className="text-xs text-danger">couldn’t load this memo. reopen it to retry.</p>}
    </section>
  );
}

interface Props {
  song: Song;
  blocks: Block[];
  patterns: PickingPattern[];
  transposeOffset: number;
  ownerVoicings?: ChordVoicing[];
  personal: boolean;
}

export function PlayReferences({ song, blocks, patterns, transposeOffset, ownerVoicings, personal }: Props) {
  const chords = new Set(collectChordNames(blocks).map(name => transposeOffset ? transposeChordName(name, transposeOffset) : name));
  const patternIds = new Set(blocks.flatMap(block => block.type === 'picking' ? [block.patternId] : []));
  const picking = patterns.filter(pattern => patternIds.has(pattern.id));

  return (
    <aside id="play-references" aria-label="song reference"
      className="play-references max-h-[36dvh] shrink-0 space-y-3 lg:space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 lg:max-h-none lg:w-72 lg:py-5">
      <section>
        <h2 className="hidden lg:block">tuning &amp; capo</h2>
        <p className="text-xs text-ink-soft lg:text-[13px]">{song.tuning.openNotes.join(' ')} · {song.capo ? `capo ${song.capo}` : 'no capo'}</p>
      </section>
      {chords.size > 0 && (
        <section>
          <h2>chords</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-x-2 gap-y-4">
            {[...chords].map(name => {
              const shape = resolveVoicing(name, { song, ownerVoicings });
              return (
                <div key={name} className="flex flex-col items-center gap-1">
                  <span className="max-w-full font-mono text-[13px] font-semibold wrap-anywhere text-accent">{name}</span>
                  {shape.frets.some(f => f >= 0) ? <ChordDiagram voicing={shape} size={72} /> :
                    <span className="text-xs text-ink-faint">no shape</span>}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {song.strummingPatterns.length > 0 && (
        <section>
          <h2>strumming</h2>
          {song.strummingPatterns.map(({ id, label, pattern }) => (
            <div key={id} className="mb-3">
              <p className="text-xs wrap-anywhere text-ink-soft">{label}</p>
              <p className="font-mono text-lg leading-relaxed whitespace-pre-wrap wrap-anywhere text-accent">{pattern.replace(/\b[DU]+\b/g, strokes => strokes.replaceAll('D', '↓').replaceAll('U', '↑'))}</p>
            </div>
          ))}
        </section>
      )}
      {picking.length > 0 && (
        <section>
          <h2>picking</h2>
          {picking.map(pattern => (
            <div key={pattern.id} className="mb-3 overflow-x-auto">
              <p className="mb-2 text-xs text-ink-soft">{pattern.name}</p>
              <PickingPatternGrid steps={pattern.steps} />
            </div>
          ))}
        </section>
      )}
      {personal && song.notes && <section><h2>notes</h2><p className="text-[13px] whitespace-pre-wrap wrap-anywhere text-ink-soft">{song.notes}</p></section>}
      {personal && song.voiceMemos.length > 0 && <MemoPlayer memos={song.voiceMemos} />}
    </aside>
  );
}
