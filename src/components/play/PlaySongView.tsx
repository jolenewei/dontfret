import { useEffect, useRef, useState } from 'react';
import type { Annotation, Block, PickingPattern, Song } from '../../types';
import type { ChordTarget } from '../../types/chordTarget';
import { PlayLyricLine } from './PlayLyricLine';
import { PlayChordBars } from './PlayChordBars';
import { PlayTabBlock } from './PlayTabBlock';
import { PlayPickingPattern } from './PlayPickingPattern';
import { AnnotationLayer } from '../annotations/AnnotationLayer';
import { useWakeLock } from '../../hooks/useWakeLock';
import { FretMark } from '../FretMark';

interface Props {
  song: Song;
  blocks: Block[];
  annotations: Annotation[];
  patterns: PickingPattern[];
  transposeOffset: number;
  onTransposeChange: (offset: number) => void;
  onChordClick: (target: ChordTarget, rect: DOMRect) => void;
  onExitPlay?: () => void; // omit for a public/shared view with no edit mode to return to
  footer?: React.ReactNode;
}

const FONT_SIZE_KEY = 'dontfret:play-font-size';
const DEFAULT_FONT_SIZE = 24;
const MOBILE_DEFAULT_FONT_SIZE = 17;
const MIN_FONT_SIZE = 14;
const MAX_FONT_SIZE = 48;
const DEFAULT_SPEED = 30; // px/sec fallback when no durationSeconds is set

export function PlaySongView({ song, blocks, annotations, patterns, transposeOffset, onTransposeChange, onChordClick, onExitPlay, footer }: Props) {
  const [fontSize, setFontSize] = useState(() => {
    const saved = Number(localStorage.getItem(FONT_SIZE_KEY));
    if (saved >= MIN_FONT_SIZE && saved <= MAX_FONT_SIZE) return saved;
    return window.innerWidth < 640 ? MOBILE_DEFAULT_FONT_SIZE : DEFAULT_FONT_SIZE;
  });
  const [scrolling, setScrolling] = useState(false);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const lastTsRef = useRef<number | undefined>(undefined);
  const speedEstimatedRef = useRef(false);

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

    const container = scrollRef.current;
    if (container && song.durationSeconds && !speedEstimatedRef.current) {
      const scrollable = container.scrollHeight - container.clientHeight;
      if (scrollable > 0) setSpeed(scrollable / song.durationSeconds);
      speedEstimatedRef.current = true;
    }

    function step(ts: number) {
      const container = scrollRef.current;
      if (!container) return;
      if (lastTsRef.current !== undefined) {
        const dt = (ts - lastTsRef.current) / 1000;
        container.scrollTop += speed * dt;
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
    <div className="flex h-screen flex-col bg-bg text-ink">
      <header className="border-b border-line px-4 py-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <FretMark size={20} className="text-accent" />
            <span className="font-display text-sm font-bold text-ink">don't fret</span>
          </div>
          {onExitPlay && (
            <button onClick={onExitPlay} className="text-sm text-ink-faint hover:text-ink">
              done
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-faint">
          <div className="flex items-center gap-1.5">
            <span className="mr-0.5">speed</span>
            <button
              onClick={() => {
                speedEstimatedRef.current = true;
                setSpeed((s) => Math.max(5, s - 10));
              }}
              className="rounded-full border border-line px-2 py-1 hover:border-accent-dim hover:text-ink"
            >
              −
            </button>
            <span className="w-6 text-center text-ink-soft">{speed}</span>
            <button
              onClick={() => {
                speedEstimatedRef.current = true;
                setSpeed((s) => Math.min(150, s + 10));
              }}
              className="rounded-full border border-line px-2 py-1 hover:border-accent-dim hover:text-ink"
            >
              +
            </button>
          </div>
          <button
            onClick={() => setScrolling((s) => !s)}
            className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            {scrolling ? 'stop' : 'autoscroll'}
          </button>

          <div className="h-4 w-px bg-line" />

          <div className="flex items-center gap-1">
            transpose
            <button onClick={() => onTransposeChange(transposeOffset - 1)} className="rounded-full border border-line px-2 py-1 hover:text-ink">
              −
            </button>
            <span className="w-6 text-center">{transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset}</span>
            <button onClick={() => onTransposeChange(transposeOffset + 1)} className="rounded-full border border-line px-2 py-1 hover:text-ink">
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

          {song.capo > 0 && <span>capo: {song.capo}</span>}

          <button
            onClick={() => setShowAnnotations((v) => !v)}
            className={`rounded-full border px-2 py-1 ${showAnnotations ? 'border-accent-dim text-accent' : 'border-line hover:text-ink'}`}
          >
            notes {showAnnotations ? 'on' : 'off'}
          </button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-1 font-bold text-ink" style={{ fontSize: fontSize * 1.4 }}>
            {song.title || 'untitled song'}
          </h1>
          {song.artist && (
            <p className="mb-8 text-ink-soft" style={{ fontSize: fontSize * 0.7 }}>
              {song.artist}
            </p>
          )}

          <div ref={contentRef} className="relative">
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
            <AnnotationLayer containerRef={contentRef} annotations={annotations} visible={showAnnotations} layoutVersion={fontSize} />
          </div>

          <div style={{ height: '40vh' }} />
        </div>
      </div>

      {footer}
    </div>
  );
}
