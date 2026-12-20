import { RecordDisc } from '../RecordDisc';
import { useEffect, useRef, useState } from 'react';
import type { Annotation, Block, ChordVoicing, PickingPattern, Song } from '../../types';
import type { ChordTarget } from '../../types/chordTarget';
import { PlayLyricLine } from './PlayLyricLine';
import { PlayChordBars } from './PlayChordBars';
import { PlayTabBlock } from './PlayTabBlock';
import { PlayPickingPattern } from './PlayPickingPattern';
import { AnnotationLayer } from '../annotations/AnnotationLayer';
import { useWakeLock } from '../../hooks/useWakeLock';
import { PlayReferences } from './PlayReferences';
import { FretMark } from '../FretMark';

interface Props {
  song: Song;
  blocks: Block[];
  annotations: Annotation[];
  patterns: PickingPattern[];
  ownerVoicings?: ChordVoicing[];
  transposeOffset: number;
  onTransposeChange: (offset: number) => void;
  onChordClick: (target: ChordTarget, rect: DOMRect) => void;
  onExitPlay?: () => void; // omit for a public/shared view with no edit mode to return to
  footer?: React.ReactNode;
}

const FONT_SIZE_KEY = 'dontfret:play-font-size:v2';
const DEFAULT_FONT_SIZE = 21;
const MOBILE_DEFAULT_FONT_SIZE = 16;
const MIN_FONT_SIZE = 14;
const MAX_FONT_SIZE = 48;
const DEFAULT_SPEED = 60; // px/sec — fast enough to be unmistakable at a glance
const MIN_SPEED = 20; // below this, movement is too subtle to register as "working"
const MAX_SPEED = 200;
const SPEED_STEP = 20;

export function PlaySongView({ song, blocks, annotations, patterns, ownerVoicings, transposeOffset, onTransposeChange, onChordClick, onExitPlay, footer }: Props) {
  const [fontSize, setFontSize] = useState(() => {
    const saved = Number(localStorage.getItem(FONT_SIZE_KEY));
    if (saved >= MIN_FONT_SIZE && saved <= MAX_FONT_SIZE) return saved;
    // Earlier versions stored the default even when the controls were never used.
    const previous = Number(localStorage.getItem('dontfret:play-font-size'));
    if (previous >= MIN_FONT_SIZE && previous <= MAX_FONT_SIZE && previous !== 24 && previous !== 17) return previous;
    return window.innerWidth < 640 ? MOBILE_DEFAULT_FONT_SIZE : DEFAULT_FONT_SIZE;
  });
  const [showReference, setShowReference] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [fullscreen, setFullscreen] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === document.documentElement);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setCompact(false);
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('fullscreenchange', sync);
    };
  }, []);

  async function toggleFullscreen() {
    if (compact) {
      setCompact(false);
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Mobile browsers and embedded views can deny native fullscreen.
      setCompact(true);
    }
  }

  const [scrolling, setScrolling] = useState(false);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const lastTsRef = useRef<number | undefined>(undefined);

  useWakeLock(true);

  useEffect(() => {
    localStorage.setItem(FONT_SIZE_KEY, String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    if (!scrolling) {
      lastTsRef.current = undefined;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    let remainder = 0;
    function step(ts: number) {
      const container = scrollRef.current;
      if (!container) return;
      if (lastTsRef.current !== undefined) {
        const dt = (ts - lastTsRef.current) / 1000;
        // Browsers can round subpixel writes to zero at low speeds.
        const distance = speed * Math.min(dt, 0.1) + remainder;
        remainder = distance % 1;
        container.scrollTop += Math.floor(distance);
        if (container.scrollTop >= container.scrollHeight - container.clientHeight - 1) {
          setScrolling(false);
          return;
        }
      }
      lastTsRef.current = ts;
      rafRef.current = requestAnimationFrame(step);
    }
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrolling, speed]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-ink">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        {onExitPlay ? (
          <button onClick={async () => {
            if (fullscreen) await toggleFullscreen();
            onExitPlay();
          }} className="font-display text-lg hover:text-accent sm:text-xl">← edit song</button>
        ) : (
          <div className="flex items-center gap-1.5">
            <FretMark size={23} />
            <span className="font-display text-xl">don't fret</span>
          </div>
        )}
        <div className="flex items-center gap-3 text-xs lg:order-last">
          <button aria-expanded={showReference} aria-controls={showReference ? 'play-references' : undefined}
            className="rounded-lg px-2 py-2 text-accent hover:bg-accent-soft aria-expanded:bg-accent-soft"
            onClick={() => setShowReference(v => !v)}>
            {showReference ? 'hide' : 'show'} chords &amp; patterns
          </button>
          {compact && <button className="text-accent" onClick={() => setScrolling(v => !v)}>{scrolling ? 'stop' : 'scroll'}</button>}
          <button aria-label={compact ? 'show controls' : fullscreen ? 'exit fullscreen' : 'fullscreen'}
              title={compact ? 'show controls' : fullscreen ? 'exit fullscreen' : 'fullscreen'}
              onClick={toggleFullscreen} className="p-1 hover:text-accent">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={fullscreen || compact ? 'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
              </svg>
          </button>
        </div>
        <div className={`${compact ? 'hidden' : 'flex'} w-full flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-soft lg:w-auto`}>
          <div className="flex items-center gap-1.5">
            <span className="mr-0.5">speed</span>
            <button
              aria-label="decrease speed"
              onClick={() => setSpeed((s) => Math.max(MIN_SPEED, s - SPEED_STEP))}
              className="rounded-full border border-line px-2 py-1 hover:border-accent-dim hover:text-ink"
            >
              −
            </button>
            <span className="w-6 text-center text-ink-soft">{speed}</span>
            <button
              aria-label="increase speed"
              onClick={() => setSpeed((s) => Math.min(MAX_SPEED, s + SPEED_STEP))}
              className="rounded-full border border-line px-2 py-1 hover:border-accent-dim hover:text-ink"
            >
              +
            </button>
          </div>
          <button
            onClick={() => setScrolling((s) => !s)}
            className="pen-action px-4 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            {scrolling ? 'stop' : 'autoscroll'}
          </button>

          <div className="hidden h-4 w-px bg-line sm:block" />

          <div className="flex items-center gap-1">
            transpose
            <button aria-label="transpose down" onClick={() => onTransposeChange(transposeOffset - 1)} className="rounded-full border border-line px-2 py-1 hover:text-ink">
              −
            </button>
            <span className="w-6 text-center">{transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset}</span>
            <button aria-label="transpose up" onClick={() => onTransposeChange(transposeOffset + 1)} className="rounded-full border border-line px-2 py-1 hover:text-ink">
              +
            </button>
          </div>

          <div className="flex items-center gap-1">
            text
            <button
              onClick={() => setFontSize((s) => Math.max(MIN_FONT_SIZE, s - 2))}
              className="rounded-full border border-line px-2 py-1 hover:text-ink"
            >
              a−
            </button>
            <button
              onClick={() => setFontSize((s) => Math.min(MAX_FONT_SIZE, s + 2))}
              className="rounded-full border border-line px-2 py-1 hover:text-ink"
            >
              a+
            </button>
          </div>

          <button
            aria-pressed={showAnnotations}
            onClick={() => setShowAnnotations((v) => !v)}
            className={`rounded-full border px-2 py-1 ${showAnnotations ? 'border-accent-dim text-accent' : 'border-line hover:text-ink'}`}
          >
            notes {showAnnotations ? 'on' : 'off'}
          </button>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col lg:flex-row">
        {showReference && (
          <PlayReferences song={song} blocks={blocks} patterns={patterns} ownerVoicings={ownerVoicings}
            transposeOffset={transposeOffset} personal={!!onExitPlay} />
        )}
        <main ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <div className="play-heading mb-6 flex items-center gap-3 sm:gap-4">
              <RecordDisc id={song.id} />
              <div className="min-w-0">
                <h1 className="font-display text-3xl wrap-anywhere sm:text-5xl">
                  {song.title || 'untitled song'}
                </h1>
                {song.artist && <p className="text-sm wrap-anywhere text-ink-soft">{song.artist}</p>}
                <p className="mt-1 text-xs text-ink-faint">
                  {song.capo ? `capo ${song.capo}` : 'no capo'} · {song.tuning.name || song.tuning.openNotes.join(' ')} tuning
                  {song.bpm ? ` · ${song.bpm} bpm` : ''}
                </p>
              </div>
            </div>

            <div ref={contentRef} className={`relative ${annotations.length ? 'min-h-[45dvh] pb-24' : ''}`}>
              {blocks.map((block) => (
                <div key={block.id} data-block-id={block.id}>
                  {block.type === 'lyric' && (
                    <PlayLyricLine block={block} transposeOffset={transposeOffset} fontSize={fontSize} onChordClick={onChordClick} />
                  )}
                  {block.type === 'chordBars' && (
                    <PlayChordBars block={block} transposeOffset={transposeOffset} fontSize={fontSize} onChordClick={onChordClick} />
                  )}
                  {block.type === 'tab' && <PlayTabBlock block={block} tuning={song.tuning} fontSize={fontSize} />}
                  {block.type === 'picking' && (
                    <PlayPickingPattern
                      block={block}
                      patterns={patterns}
                      transposeOffset={transposeOffset}
                      fontSize={fontSize}
                      onChordClick={onChordClick}
                    />
                  )}
                  {block.type === 'section' && (
                    <h2 className="mb-2 mt-6 font-bold uppercase tracking-wide text-ink-soft" style={{ fontSize: fontSize * 0.7 }}>
                      {block.label}
                    </h2>
                  )}
                </div>
              ))}
              <AnnotationLayer containerRef={contentRef} annotations={annotations} visible={showAnnotations} layoutVersion={`${fontSize}-${showReference}`} />
            </div>

            <div style={{ height: '40vh' }} />
          </div>
        </main>
      </div>

      {footer}
    </div>
  );
}
