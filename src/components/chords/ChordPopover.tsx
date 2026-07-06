import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChordVoicing, Tuning } from '../../types';
import { ChordDiagram } from './ChordDiagram';
import { FretGridEditor } from './FretGridEditor';
import { playChordVoicing } from '../../lib/chordEngine/playback';
import { nameChordFromFrets } from '../../lib/chordEngine/autoNamer';

interface Props {
  anchorRect: DOMRect;
  name: string;
  voicing: ChordVoicing;
  tuning: Tuning;
  readOnly?: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
  onSaveVoicing: (name: string, frets: number[], scope: 'song' | 'global') => void;
}

// One surface for everything a chord anchor needs: click a pill to open
// it, type a known name, or tap out an unfamiliar fingering and let the
// auto-namer figure out what it's called (spec §6, §8).
export function ChordPopover({ anchorRect, name, voicing, tuning, readOnly, onRename, onDelete, onClose, onSaveVoicing }: Props) {
  const [draftName, setDraftName] = useState(name);
  const [drawing, setDrawing] = useState(false);
  const [draftFrets, setDraftFrets] = useState<number[]>(voicing.frets);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftName(name);
    setDraftFrets(voicing.frets);
  }, [name, voicing]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const suggested = useMemo(() => (drawing ? nameChordFromFrets(draftFrets, tuning) : null), [drawing, draftFrets, tuning]);

  useEffect(() => {
    if (drawing && suggested) setDraftName(suggested.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested]);

  function commitRename() {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== name) onRename(trimmed);
  }

  function startDrawing() {
    setDraftFrets(voicing.frets.some((f) => f !== -1) ? voicing.frets : [-1, -1, -1, -1, -1, -1]);
    setDrawing(true);
  }

  function applyDrawnName() {
    if (draftName.trim()) onRename(draftName.trim());
    setDrawing(false);
  }

  const previewVoicing: ChordVoicing = drawing
    ? { id: 'draft', name: draftName, frets: draftFrets, baseFret: 1, source: 'custom' }
    : voicing;

  const isMobile = window.innerWidth < 640;
  const style: React.CSSProperties = isMobile
    ? { position: 'fixed', left: 0, right: 0, bottom: 0 }
    : {
        position: 'fixed',
        top: Math.min(anchorRect.bottom + 8, window.innerHeight - 380),
        left: Math.min(Math.max(anchorRect.left - 70, 8), window.innerWidth - 260),
      };

  return (
    <>
      <div className="fixed inset-0 z-40" />
      <div
        ref={panelRef}
        style={style}
        className={`z-50 flex flex-col items-center gap-3 border border-line bg-panel p-4 shadow-xl ${
          isMobile ? 'rounded-t-2xl' : 'w-64 rounded-2xl'
        }`}
      >
        {readOnly ? (
          <p className="text-sm font-semibold text-ink">{name}</p>
        ) : drawing ? (
          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            className="w-28 rounded-lg bg-panel-2 px-2 py-1 text-center text-sm font-semibold text-ink outline-none ring-1 ring-accent-dim"
          />
        ) : (
          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitRename();
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="w-24 rounded-lg bg-panel-2 px-2 py-1 text-center text-sm font-semibold text-ink outline-none ring-1 ring-line focus:ring-accent-dim"
          />
        )}

        {drawing ? (
          <>
            <FretGridEditor tuning={tuning} frets={draftFrets} onChange={setDraftFrets} />
            <ChordDiagram voicing={previewVoicing} size={100} />
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
              <button onClick={() => setDrawing(false)} className="rounded-full border border-line px-2.5 py-1 text-ink-faint hover:text-ink">
                cancel
              </button>
              <button onClick={applyDrawnName} className="rounded-full bg-accent px-2.5 py-1 font-medium text-white">
                use this shape
              </button>
              <button
                onClick={() => {
                  onSaveVoicing(draftName.trim(), draftFrets, 'song');
                  applyDrawnName();
                }}
                className="rounded-full border border-line px-2.5 py-1 text-ink-soft hover:text-ink"
              >
                save to song
              </button>
              <button
                onClick={() => {
                  onSaveVoicing(draftName.trim(), draftFrets, 'global');
                  applyDrawnName();
                }}
                className="rounded-full border border-line px-2.5 py-1 text-ink-soft hover:text-ink"
              >
                save to my library
              </button>
            </div>
          </>
        ) : (
          <>
            <ChordDiagram voicing={previewVoicing} size={110} />
            <div className="flex items-center gap-2">
              <button
                onClick={() => playChordVoicing(voicing, tuning)}
                className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft hover:text-ink"
              >
                ▶ play
              </button>
              {!readOnly && (
                <button onClick={startDrawing} className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft hover:text-ink">
                  draw shape
                </button>
              )}
              {!readOnly && (
                <button onClick={onDelete} className="rounded-full border border-line px-3 py-1 text-xs text-ink-faint hover:text-danger">
                  remove
                </button>
              )}
            </div>
            {readOnly && <p className="text-[11px] text-ink-faint">reset transpose to rename</p>}
          </>
        )}
      </div>
    </>
  );
}
