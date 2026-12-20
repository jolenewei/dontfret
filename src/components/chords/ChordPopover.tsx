import { useLayoutEffect, useRef, useState } from 'react';
import type { ChordVoicing, Tuning } from '../../types';
import { ChordDiagram } from './ChordDiagram';
import { FretGridEditor } from './FretGridEditor';
import { playChordVoicing } from '../../lib/chordEngine/playback';
import { nameChordFromFrets } from '../../lib/chordEngine/autoNamer';

import { ChordPicker } from './ChordPicker';
import { builtInShapes, shapeBase } from '../../lib/chordEngine/library';

interface Props {
  anchorRect: DOMRect;
  name: string;
  voicing: ChordVoicing;
  tuning: Tuning;
  readOnly?: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
  onSaveVoicing: (name: string, frets: number[], custom: boolean) => void | Promise<void>;
  songChords?: string[];
  library?: ChordVoicing[];
}

export function ChordPopover({ anchorRect, name, voicing, tuning, readOnly, songChords = [], library = [], onRename, onDelete, onClose, onSaveVoicing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<number | null>(null);
  const [mode, setMode] = useState<'pick' | 'view' | 'draw'>(name ? 'view' : 'pick');
  const [manual, setManual] = useState<string | null>(null);
  const [draft, setDraft] = useState(voicing.frets);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [variants] = useState(() => {
    const shapes = [
      ...builtInShapes(name),
      ...library.filter(v => v.name === name).map(v => v.frets),
      voicing.frets,
    ].filter(shape => shape.some(f => f >= 0));
    return [...new Map(shapes.map(shape => [shape.join(), shape])).values()];
  });
  const [index, setIndex] = useState(() => Math.max(0, variants.findIndex(v => v.join() === voicing.frets.join())));
  const frets = mode === 'draw' ? draft : variants[index] ?? voicing.frets;
  const preview = { ...voicing, frets, baseFret: shapeBase(frets) };
  const suggestion = mode === 'draw' ? nameChordFromFrets(draft, tuning)?.name : null;
  const draftName = manual ?? suggestion ?? name;
  const playable = frets.some(f => f >= 0);

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  useLayoutEffect(() => {
    const el = dialog.current!;
    const position = () => {
      if (window.innerWidth < 640) {
        el.style.left = '';
        el.style.top = '';
        return;
      }
      el.style.left = Math.max(12, Math.min(anchorRect.left - 90, window.innerWidth - el.offsetWidth - 12)) + 'px';
      el.style.top = Math.max(12, Math.min(anchorRect.bottom + 8, window.innerHeight - el.offsetHeight - 12)) + 'px';
    };
    const observer = new ResizeObserver(position);
    observer.observe(el);
    position();
    window.addEventListener('resize', position);
    return () => { observer.disconnect(); window.removeEventListener('resize', position); };
  }, [anchorRect]);

  function choose(next: string) {
    if (next !== name) onRename(next);
    onClose();
  }

  async function save(custom: boolean, next = index) {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (custom) {
        await onSaveVoicing(draftName.trim(), draft, true);
        choose(draftName.trim());
      } else {
        await onSaveVoicing(name, variants[next], false);
        setIndex(next);
      }
    } catch {
      setError('Couldn’t save this shape. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function cycle(step: number) {
    const next = (index + step + variants.length) % variants.length;
    if (readOnly) setIndex(next);
    else void save(false, next);
  }

  const play = <button aria-label="play chord" disabled={!playable} className="rounded-lg px-3 py-2 text-sm text-accent hover:bg-accent-soft disabled:opacity-40"
    onClick={() => playChordVoicing(preview, tuning).catch(() => setError('Couldn’t play this chord.'))}>▷ play chord</button>;

  return (
    <dialog ref={dialog} aria-label="chord editor"
      onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}
      onClick={e => {
        if (e.target !== e.currentTarget || saving) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose();
      }}
      className="fixed inset-auto bottom-0 left-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-line-soft bg-white p-5 text-ink shadow-xl backdrop:bg-black/10 sm:bottom-auto sm:w-88 sm:rounded-2xl">
      <fieldset disabled={saving} className="min-w-0">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="min-w-0 truncate font-display text-3xl">{mode === 'pick' ? name ? 'change chord' : 'add chord' : mode === 'draw' ? 'draw a chord' : name}</h2>
          <button aria-label="close" className="size-8 rounded-full text-xl text-ink-soft hover:bg-panel-2" onClick={onClose}>×</button>
        </div>
        {mode === 'pick' && (
          <ChordPicker songChords={songChords} saved={library.map(v => v.name)} onChoose={choose}
            onDraw={typed => { setManual(typed || null); setDraft(Array(6).fill(-1)); setMode('draw'); }} />
        )}
        {mode === 'view' && (
          <div className="text-center">
            {playable ? (
              <div className="flex touch-pan-y items-center justify-center gap-3"
                onTouchStart={e => { swipe.current = e.touches[0].clientX; }}
                onTouchEnd={e => {
                  if (swipe.current === null || variants.length < 2) return;
                  const dx = e.changedTouches[0].clientX - swipe.current;
                  if (Math.abs(dx) > 40) cycle(dx < 0 ? 1 : -1);
                  swipe.current = null;
                }}>
                {variants.length > 1 && <button aria-label="previous shape" className="size-10 text-3xl text-accent" onClick={() => cycle(-1)}>‹</button>}
                <ChordDiagram voicing={preview} size={136} />
                {variants.length > 1 && <button aria-label="next shape" className="size-10 text-3xl text-accent" onClick={() => cycle(1)}>›</button>}
              </div>
            ) : <p className="text-sm text-ink-soft">no shape saved yet</p>}
            {variants.length > 1 && <p aria-live="polite" className="my-2 text-xs text-ink-soft">
              {index + 1} of {variants.length}{!readOnly && (saving ? ' · saving…' : ' · applies throughout this song')}
            </p>}
            {playable && play}
            {!readOnly && <div className="mt-3 flex justify-between text-sm">
              <button onClick={() => setMode('pick')}>change chord</button>
              <button onClick={() => { setDraft(frets); setManual(name); setMode('draw'); }}>{playable ? 'edit shape' : 'draw shape'}</button>
              <button className="text-ink-faint hover:text-danger" onClick={onDelete}>remove</button>
            </div>}
          </div>
        )}
        {mode === 'draw' && (
          <>
            <input aria-label="chord name" placeholder="chord name" className="w-full rounded-xl bg-panel-2 p-2 text-center text-lg text-accent"
              onKeyDown={e => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (draftName.trim() && playable) void save(true);
              }}
              value={draftName} onChange={e => setManual(e.target.value)} />
            {suggestion && manual !== null && suggestion !== manual &&
              <button className="w-full py-1 text-xs text-accent" onClick={() => setManual(null)}>use suggested name · {suggestion}</button>}
            <FretGridEditor frets={draft} tuning={tuning} onChange={setDraft} />
            <div className="mt-3 flex items-center justify-between text-sm">
              <button onClick={() => setMode(name ? 'view' : 'pick')}>back</button>
              {play}
              <button className="pen-action px-3 py-2 disabled:opacity-40" disabled={!draftName.trim() || !playable} onClick={() => save(true)}>save chord</button>
            </div>
          </>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </fieldset>
    </dialog>
  );
}
