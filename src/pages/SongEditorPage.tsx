import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { useSongStore } from '../store/useSongStore';
import { useCustomVoicingStore } from '../store/useCustomVoicingStore';
import { usePickingPatternStore } from '../store/usePickingPatternStore';
import { useHistory } from '../hooks/useHistory';
import { LyricLineBlock } from '../components/editor/LyricLineBlock';
import { ChordBarsBlockEditor } from '../components/editor/ChordBarsBlockEditor';
import { TabBlockEditor } from '../components/editor/TabBlockEditor';
import { PickingPatternBlockEditor } from '../components/editor/PickingPatternBlockEditor';
import { SectionLabelBlockEditor } from '../components/editor/SectionLabelBlockEditor';
import { TuningPicker } from '../components/editor/TuningPicker';
import { ChordPopover } from '../components/chords/ChordPopover';
import { PlaySongView } from '../components/play/PlaySongView';
import { resolveVoicing } from '../lib/chordEngine/resolve';
import { transposeChordName } from '../lib/chordEngine/chordName';
import type { Block, ChordBarsBlock, LyricBlock, PickingPatternBlock, SectionLabelBlock, TabBlock } from '../types';
import type { ChordTarget } from '../types/chordTarget';

type SaveStatus = 'idle' | 'saving' | 'saved';

type OpenPopover = ChordTarget & { rect: DOMRect };

export function SongEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { songs, fetchSongs, editSong, removeSong } = useSongStore();
  const { voicings: ownerVoicings, fetchVoicings, addVoicing } = useCustomVoicingStore();
  const { patterns, fetchPatterns, addPattern } = usePickingPatternStore();
  const [loaded, setLoaded] = useState(false);

  const song = songs.find((s) => s.id === id);

  useEffect(() => {
    if (!song) {
      fetchSongs().then(() => setLoaded(true));
    } else {
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    fetchVoicings();
    fetchPatterns();
  }, [fetchVoicings, fetchPatterns]);

  const blocksHistory = useHistory<Block[]>(song?.blocks ?? []);
  const justLoadedRef = useRef(true);
  const [newestBlockId, setNewestBlockId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [transposeOffset, setTransposeOffset] = useState(0);
  const [openPopover, setOpenPopover] = useState<OpenPopover | null>(null);
  const [mode, setMode] = useState<'edit' | 'play'>('edit');

  // Load (or reload) the working copy whenever we land on a different song.
  useEffect(() => {
    if (song) {
      blocksHistory.reset(song.blocks);
      justLoadedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id]);

  // Debounced autosave — skips the run right after a reset/load.
  useEffect(() => {
    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }
    if (!song) return;
    setSaveStatus('saving');
    const timeout = setTimeout(async () => {
      await editSong(song.id, { blocks: blocksHistory.value });
      setSaveStatus('saved');
    }, 800);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksHistory.value]);

  // Cmd/Ctrl+Z / Shift+Z for undo/redo, but let native input undo win
  // while focus is inside a text field.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const isMod = e.metaKey || e.ctrlKey;
      if (!isMod || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) blocksHistory.redo();
      else blocksHistory.undo();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  function updateBlock(updated: Block) {
    blocksHistory.set(blocksHistory.value.map((b) => (b.id === updated.id ? updated : b)));
  }

  function deleteBlock(blockId: string) {
    blocksHistory.set(
      blocksHistory.value.filter((b) => b.id !== blockId).map((b, i) => ({ ...b, order: i }))
    );
  }

  function addBlock(type: Block['type']) {
    const order = blocksHistory.value.length;
    let block: Block;
    switch (type) {
      case 'lyric':
        block = { id: uuidv4(), order, type: 'lyric', text: '', chords: [] } satisfies LyricBlock;
        break;
      case 'chordBars':
        block = { id: uuidv4(), order, type: 'chordBars', bars: [{ chords: [] }] } satisfies ChordBarsBlock;
        break;
      case 'tab':
        block = { id: uuidv4(), order, type: 'tab', lines: ['', '', '', '', '', ''] } satisfies TabBlock;
        break;
      case 'picking':
        block = { id: uuidv4(), order, type: 'picking', patternId: '', overChord: null } satisfies PickingPatternBlock;
        break;
      case 'section':
        block = { id: uuidv4(), order, type: 'section', label: '' } satisfies SectionLabelBlock;
        break;
    }
    blocksHistory.set([...blocksHistory.value, block]);
    setNewestBlockId(block.id);
  }

  async function handleSaveVoicing(name: string, frets: number[], scope: 'song' | 'global') {
    if (!song || !name) return;
    if (scope === 'global') {
      await addVoicing({ name, frets, baseFret: 1 });
    } else {
      await editSong(song.id, {
        customVoicings: [...song.customVoicings, { id: uuidv4(), name, frets, baseFret: 1, source: 'custom' }],
      });
    }
  }

  // Chords live in different shapes depending on block type (an id'd
  // AnchoredChord on lyric lines, a bare string in a bar, or a single
  // overChord string on a picking block) — this normalizes all three so
  // one ChordPopover instance can view/rename/delete any of them.
  function resolveOpenChord(): { name: string; rename: (name: string) => void; remove: () => void } | null {
    if (!openPopover) return null;
    const block = blocksHistory.value.find((b) => b.id === openPopover.blockId);
    if (!block) return null;

    if (openPopover.kind === 'lyric' && block.type === 'lyric') {
      const chord = block.chords.find((c) => c.id === openPopover.chordId);
      if (!chord) return null;
      return {
        name: chord.name,
        rename: (name) => updateBlock({ ...block, chords: block.chords.map((c) => (c.id === chord.id ? { ...c, name } : c)) }),
        remove: () => updateBlock({ ...block, chords: block.chords.filter((c) => c.id !== chord.id) }),
      };
    }

    if (openPopover.kind === 'bar' && block.type === 'chordBars') {
      const bar = block.bars[openPopover.barIndex];
      const name = bar?.chords[openPopover.chordIndex];
      if (name === undefined) return null;
      return {
        name,
        rename: (newName) => {
          const bars = block.bars.map((b, i) =>
            i === openPopover.barIndex ? { chords: b.chords.map((c, ci) => (ci === openPopover.chordIndex ? newName : c)) } : b
          );
          updateBlock({ ...block, bars });
        },
        remove: () => {
          const bars = block.bars.map((b, i) =>
            i === openPopover.barIndex ? { chords: b.chords.filter((_, ci) => ci !== openPopover.chordIndex) } : b
          );
          updateBlock({ ...block, bars });
        },
      };
    }

    if (openPopover.kind === 'picking' && block.type === 'picking' && block.overChord) {
      return {
        name: block.overChord,
        rename: (name) => updateBlock({ ...block, overChord: name }),
        remove: () => updateBlock({ ...block, overChord: null }),
      };
    }

    return null;
  }

  const openChordInfo = resolveOpenChord();
  const openDisplayName = openChordInfo ? (transposeOffset ? transposeChordName(openChordInfo.name, transposeOffset) : openChordInfo.name) : '';

  if (mode === 'play') {
    return (
      <>
        <PlaySongView
          song={song}
          blocks={blocksHistory.value}
          patterns={patterns}
          transposeOffset={transposeOffset}
          onTransposeChange={setTransposeOffset}
          onChordClick={(target, rect) => setOpenPopover({ ...target, rect })}
          onExitPlay={() => setMode('edit')}
        />
        {openPopover && openChordInfo && (
          <ChordPopover
            anchorRect={openPopover.rect}
            name={openDisplayName}
            voicing={resolveVoicing(openDisplayName, { song, ownerVoicings })}
            tuning={song.tuning}
            readOnly
            onRename={() => {}}
            onDelete={() => {}}
            onClose={() => setOpenPopover(null)}
            onSaveVoicing={() => {}}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <button onClick={() => navigate('/home')} className="text-sm text-ink-faint hover:text-ink">
          ← back
        </button>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setMode('play')}
            className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-white"
          >
            ▶ play
          </button>

          <div className="flex items-center gap-1 text-xs">
            <span className="mr-1 text-ink-faint">transpose</span>
            <button
              onClick={() => setTransposeOffset((o) => o - 1)}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:text-ink"
            >
              −
            </button>
            <span className="w-6 text-center text-ink-soft">{transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset}</span>
            <button
              onClick={() => setTransposeOffset((o) => o + 1)}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:text-ink"
            >
              +
            </button>
            {transposeOffset !== 0 && (
              <button onClick={() => setTransposeOffset(0)} className="ml-1 text-ink-faint hover:text-ink">
                reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 text-xs">
            <button
              onClick={blocksHistory.undo}
              disabled={!blocksHistory.canUndo}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:text-ink disabled:opacity-30"
            >
              undo
            </button>
            <button
              onClick={blocksHistory.redo}
              disabled={!blocksHistory.canRedo}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:text-ink disabled:opacity-30"
            >
              redo
            </button>
          </div>
          <span className="w-12 text-xs text-ink-faint">
            {saveStatus === 'saving' ? 'saving…' : saveStatus === 'saved' ? 'saved' : ''}
          </span>
          <button onClick={handleDelete} className="text-xs text-ink-faint hover:text-warn">
            delete song
          </button>
        </div>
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
          className="mb-6 w-full border-none bg-transparent text-sm text-ink-soft outline-none placeholder-ink-faint"
        />

        <div className="mb-10">
          <TuningPicker
            tuning={song.tuning}
            capo={song.capo}
            onChangeTuning={(tuning) => editSong(song.id, { tuning })}
            onChangeCapo={(capo) => editSong(song.id, { capo })}
          />
          {song.capo > 0 && <p className="mt-2 text-xs text-ink-faint">capo: {song.capo}</p>}
        </div>

        <div>
          {blocksHistory.value.map((block) => {
            switch (block.type) {
              case 'lyric':
                return (
                  <LyricLineBlock
                    key={block.id}
                    block={block}
                    onChange={updateBlock}
                    onDelete={() => deleteBlock(block.id)}
                    onChordClick={(chord, rect) => setOpenPopover({ kind: 'lyric', blockId: block.id, chordId: chord.id, rect })}
                    transposeOffset={transposeOffset}
                    autoFocus={block.id === newestBlockId}
                  />
                );
              case 'chordBars':
                return (
                  <ChordBarsBlockEditor
                    key={block.id}
                    block={block}
                    transposeOffset={transposeOffset}
                    onChange={updateBlock}
                    onDelete={() => deleteBlock(block.id)}
                    onChordClick={(barIndex, chordIndex, rect) => setOpenPopover({ kind: 'bar', blockId: block.id, barIndex, chordIndex, rect })}
                  />
                );
              case 'tab':
                return (
                  <TabBlockEditor
                    key={block.id}
                    block={block}
                    tuning={song.tuning}
                    onChange={updateBlock}
                    onDelete={() => deleteBlock(block.id)}
                  />
                );
              case 'picking':
                return (
                  <PickingPatternBlockEditor
                    key={block.id}
                    block={block}
                    patterns={patterns}
                    transposeOffset={transposeOffset}
                    onChange={updateBlock}
                    onDelete={() => deleteBlock(block.id)}
                    onCreatePattern={addPattern}
                    onChordClick={(rect) => setOpenPopover({ kind: 'picking', blockId: block.id, rect })}
                  />
                );
              case 'section':
                return (
                  <SectionLabelBlockEditor key={block.id} block={block} onChange={updateBlock} onDelete={() => deleteBlock(block.id)} />
                );
              default:
                return null;
            }
          })}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
          <button onClick={() => addBlock('lyric')} className="text-ink-faint hover:text-accent">
            + lyric line
          </button>
          <button onClick={() => addBlock('chordBars')} className="text-ink-faint hover:text-accent">
            + chords
          </button>
          <button onClick={() => addBlock('tab')} className="text-ink-faint hover:text-accent">
            + tab
          </button>
          <button onClick={() => addBlock('picking')} className="text-ink-faint hover:text-accent">
            + picking pattern
          </button>
          <button onClick={() => addBlock('section')} className="text-ink-faint hover:text-accent">
            + section label
          </button>
        </div>
      </main>

      {openPopover && openChordInfo && (
        <ChordPopover
          anchorRect={openPopover.rect}
          name={openDisplayName}
          voicing={resolveVoicing(openDisplayName, { song, ownerVoicings })}
          tuning={song.tuning}
          readOnly={transposeOffset !== 0}
          onRename={(name) => openChordInfo.rename(name)}
          onDelete={() => {
            openChordInfo.remove();
            setOpenPopover(null);
          }}
          onClose={() => setOpenPopover(null)}
          onSaveVoicing={handleSaveVoicing}
        />
      )}
    </div>
  );
}
