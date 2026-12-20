import { flushSync } from 'react-dom';
import { shapeBase } from '../lib/chordEngine/library';
import { RecordDisc } from '../components/RecordDisc';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FAVORITES, libraryFolders } from '../lib/collections';
import { useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { useSongStore } from '../store/useSongStore';
import { useCustomVoicingStore } from '../store/useCustomVoicingStore';
import { usePickingPatternStore } from '../store/usePickingPatternStore';
import { useCollectionStore } from '../store/useCollectionStore';
import { useHistory } from '../hooks/useHistory';
import { LyricLineBlock } from '../components/editor/LyricLineBlock';
import { ChordBarsBlockEditor } from '../components/editor/ChordBarsBlockEditor';
import { TabBlockEditor } from '../components/editor/TabBlockEditor';
import { PickingPatternBlockEditor } from '../components/editor/PickingPatternBlockEditor';
import { SectionLabelBlockEditor } from '../components/editor/SectionLabelBlockEditor';
import { TuningPicker } from '../components/editor/TuningPicker';
import { RepertoirePanel } from '../components/editor/RepertoirePanel';
import { VoiceMemoPanel } from '../components/editor/VoiceMemoPanel';
import { ChordChartPanel } from '../components/editor/ChordChartPanel';
import { StrummingPatternsPanel } from '../components/editor/StrummingPatternsPanel';
import { ChordPopover } from '../components/chords/ChordPopover';
import { PlaySongView } from '../components/play/PlaySongView';
import { AnnotationLayer } from '../components/annotations/AnnotationLayer';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { resolveVoicing } from '../lib/chordEngine/resolve';
import { transposeChordName } from '../lib/chordEngine/chordName';
import { collectChordNames } from '../lib/chordEngine/collect';
import { songToChordPro } from '../lib/chordpro/export';
import { downloadSongPdf } from '../lib/pdf/export';
import { downloadTextFile, slugify } from '../lib/download';
import type { Annotation, Block, ChordBarsBlock, LyricBlock, PickingPatternBlock, SectionLabelBlock, TabBlock } from '../types';
import type { ChordTarget } from '../types/chordTarget';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

type OpenPopover = ChordTarget & { rect: DOMRect; insertAt?: number };

interface EditorDoc {
  blocks: Block[];
  annotations: Annotation[];
}

export function SongEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromFolder = state?.folder;
  const origin = useNavigationType() === 'PUSH' ? state?.origin : undefined;
  const sheet = useRef<HTMLElement>(null);
  const libraryUrl = fromFolder ? `/home?tab=collections&collection=${encodeURIComponent(fromFolder)}` : '/home';
  const { songs, fetchSongs, editSong, removeSong } = useSongStore();
  const { voicings: ownerVoicings, fetchVoicings, addVoicing } = useCustomVoicingStore();
  const { patterns, fetchPatterns, addPattern } = usePickingPatternStore();
  const { collections, fetchCollections, addCollection } = useCollectionStore();
  const [loaded, setLoaded] = useState(false);

  const song = songs.find((s) => s.id === id);

  // Move only the vinyl so the library and editor titles never overlap.
  useLayoutEffect(() => {
    const page = sheet.current;
    const disc = page?.querySelector('svg.record');
    if (!song?.id || !page || !disc) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = disc.getBoundingClientRect();
    const dx = origin ? origin.x - rect.left - rect.width / 2 : 0;
    const dy = origin ? origin.y - rect.top - rect.height / 2 : 0;
    const scale = origin ? origin.size / rect.width : 0.75;
    const spin = disc.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-330deg)` },
      { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
    ], { duration: 680, easing: 'cubic-bezier(.22,.68,.26,1)' });
    const fade = page.animate([{ opacity: 0.3 }, { opacity: 1 }], 180);
    return () => {
      spin.cancel();
      fade.cancel();
    };
  }, [song?.id, origin]);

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
    fetchCollections();
  }, [fetchVoicings, fetchPatterns, fetchCollections]);

  // Blocks and annotations share one undo/redo stack (spec §8).
  const docHistory = useHistory<EditorDoc>({ blocks: song?.blocks ?? [], annotations: song?.annotations ?? [] });
  const blocks = docHistory.value.blocks;
  const annotations = docHistory.value.annotations;
  const containerRef = useRef<HTMLDivElement>(null);
  const [saveRequest, setSaveRequest] = useState(0);
  const requestSave = () => setSaveRequest(n => n + 1);
  const lastRequest = useRef(0);
  const saveQueue = useRef(Promise.resolve());
  const saved = useRef<{ doc: EditorDoc; title: string; artist: string; notes: string } | null>(null);
  const [notesDraft, setNotesDraft] = useState(song?.notes ?? '');
  const [recentChords, setRecentChords] = useState<string[]>([]);
  const [newestBlockId, setNewestBlockId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [transposeOffset, setTransposeOffset] = useState(0);
  const [openPopover, setOpenPopover] = useState<OpenPopover | null>(null);
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingComment, setAddingComment] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [titleDraft, setTitleDraft] = useState(song?.title ?? '');
  const [artistDraft, setArtistDraft] = useState(song?.artist ?? '');

  const chordNames = useMemo(() => {
    const raw = collectChordNames(blocks);
    if (!transposeOffset) return raw;
    const seen = new Set<string>();
    const transposed: string[] = [];
    raw.forEach((name) => {
      const t = transposeChordName(name, transposeOffset);
      if (!seen.has(t)) {
        seen.add(t);
        transposed.push(t);
      }
    });
    return transposed;
  }, [blocks, transposeOffset]);

  // Load (or reload) the working copy whenever we land on a different song.
  useEffect(() => {
    if (song) {
      const doc = { blocks: song.blocks, annotations: song.annotations };
      docHistory.reset(doc);
      setTitleDraft(song.title);
      setArtistDraft(song.artist ?? '');
      setNotesDraft(song.notes);
      saved.current = { doc, title: song.title, artist: song.artist ?? '', notes: song.notes };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id]);

  // A blur can commit the final lyric in the same render as Enter. Flush
  // after that render and serialize writes so an older edit cannot win.
  useEffect(() => {
    if (!id || !saved.current) return;
    const immediate = saveRequest !== lastRequest.current;
    lastRequest.current = saveRequest;
    const snapshot = { doc: docHistory.value, title: titleDraft, artist: artistDraft, notes: notesDraft };
    let current = true;
    function persist() {
      saveQueue.current = saveQueue.current.then(async () => {
        const previous = saved.current;
        if (!previous || !id) return;
        const patch = {
          ...(previous.doc !== snapshot.doc ? snapshot.doc : {}),
          ...(previous.title !== snapshot.title ? { title: snapshot.title } : {}),
          ...(previous.artist !== snapshot.artist ? { artist: snapshot.artist || null } : {}),
          ...(previous.notes !== snapshot.notes ? { notes: snapshot.notes } : {}),
        };
        if (Object.keys(patch).length) await editSong(id, patch);
        saved.current = snapshot;
        if (current) setSaveStatus('saved');
      }).catch(() => { if (current) setSaveStatus('failed'); });
    }
    setSaveStatus('saving');
    const timer = immediate ? undefined : setTimeout(persist, 600);
    if (immediate) persist();
    return () => { current = false; clearTimeout(timer); };
  }, [id, docHistory.value, titleDraft, artistDraft, notesDraft, saveRequest, editSong]);

  function commitOnEnter(e: React.KeyboardEvent) {
    if (e.defaultPrevented || e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    const field = e.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (field instanceof HTMLTextAreaElement && e.shiftKey) return;
    if (field instanceof HTMLInputElement && !['text', 'number', 'search'].includes(field.type)) return;
    e.preventDefault();
    field.blur();
    if (containerRef.current?.contains(field)) requestSave();
  }

  // Cmd/Ctrl+Z / Shift+Z for undo/redo, but let native input undo win
  // while focus is inside a text field.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const isMod = e.metaKey || e.ctrlKey;
      if (!isMod || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) docHistory.redo();
      else docHistory.undo();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!loaded && !song) {
    return <div className="flex h-screen items-center justify-center text-ink-faint text-sm">loading…</div>;
  }

  if (!song) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-ink-faint text-sm">
        <p>couldn't find that song.</p>
        <button onClick={() => navigate(libraryUrl, { viewTransition: true })} className="text-accent hover:underline">
          back to your songs
        </button>
      </div>
    );
  }

  async function handleDelete() {
    if (!song) return;
    setConfirmingDelete(false);
    await removeSong(song.id);
    navigate('/home');
  }

  function updateBlock(updated: Block) {
    docHistory.set({ ...docHistory.value, blocks: blocks.map((b) => (b.id === updated.id ? updated : b)) });
  }

  function deleteBlock(blockId: string) {
    docHistory.set({
      ...docHistory.value,
      blocks: blocks.filter((b) => b.id !== blockId).map((b, i) => ({ ...b, order: i })),
    });
  }

  function updateAnnotations(updated: Annotation[]) {
    docHistory.set({ ...docHistory.value, annotations: updated });
    requestSave();
  }

  function addBlock(type: Block['type']) {
    const order = blocks.length;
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
    docHistory.set({ ...docHistory.value, blocks: [...blocks, block] });
    setNewestBlockId(block.id);
  }

  async function handleSaveVoicing(name: string, frets: number[], custom: boolean) {
    if (!song || !name) return;
    const baseFret = shapeBase(frets);
    const shape = { name, frets, baseFret };
    if (custom && !useCustomVoicingStore.getState().voicings.some(v => v.name === name && v.frets.join() === frets.join())) {
      await addVoicing(shape);
    }
    await editSong(song.id, {
      customVoicings: [
        ...song.customVoicings.filter(v => v.name !== name),
        { ...shape, id: uuidv4(), source: 'custom' },
      ],
    });
  }

  // Chords live in different shapes depending on block type (an id'd
  // AnchoredChord on lyric lines, a bare string in a bar, or a single
  // overChord string on a picking block) — this normalizes all three so
  // one ChordPopover instance can view/rename/delete any of them.
  function resolveOpenChord(): { name: string; rename: (name: string) => void; remove: () => void } | null {
    if (!openPopover) return null;
    const block = blocks.find((b) => b.id === openPopover.blockId);
    if (!block) return null;

    if (openPopover.kind === 'lyric' && block.type === 'lyric') {
      const { insertAt, chordId } = openPopover;
      if (insertAt !== undefined) {
        return {
          name: '',
          rename: name => updateBlock({ ...block, chords: [...block.chords, { id: chordId, name, charIndex: insertAt }] }),
          remove: () => {},
        };
      }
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
      if (bar && openPopover.chordIndex === bar.chords.length) {
        return {
          name: '',
          rename: name => updateBlock({ ...block, bars: block.bars.map(b => b === bar ? { chords: [...b.chords, name] } : b) }),
          remove: () => {},
        };
      }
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

    if (openPopover.kind === 'picking' && block.type === 'picking') {
      return {
        name: block.overChord ?? '',
        rename: (name) => updateBlock({ ...block, overChord: name }),
        remove: () => updateBlock({ ...block, overChord: null }),
      };
    }

    return null;
  }

  const openChordInfo = resolveOpenChord();
  const openDisplayName = openChordInfo ? (transposeOffset ? transposeChordName(openChordInfo.name, transposeOffset) : openChordInfo.name) : '';

  function switchMode(next: 'edit' | 'play') {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMode(next);
      return;
    }
    document.startViewTransition(() => flushSync(() => setMode(next)));
  }

  if (mode === 'play') {
    return (
      <>
        <PlaySongView
          song={{ ...song, title: titleDraft, artist: artistDraft, notes: notesDraft }}
          ownerVoicings={ownerVoicings}
          blocks={blocks}
          annotations={annotations}
          patterns={patterns}
          transposeOffset={transposeOffset}
          onTransposeChange={setTransposeOffset}
          onChordClick={(target, rect) => setOpenPopover({ ...target, rect })}
          onExitPlay={() => switchMode('edit')}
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
    <div className="min-h-screen bg-bg text-ink" onKeyDown={commitOnEnter}>
      <header className="sm:sticky sm:top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-panel/90 px-4 py-3.5 backdrop-blur sm:px-6">
        <button onClick={() => navigate(libraryUrl, { viewTransition: true })} className="font-display text-2xl font-bold text-ink">
          ← {fromFolder ? 'collection' : 'your songs'}
        </button>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <button
            onClick={() => switchMode('play')}
            className="pen-action px-4 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            ▶ play
          </button>

          <div className="hidden h-5 w-px bg-line sm:block" />

          <div className="flex items-center gap-1.5 text-xs">
            <span className="mr-0.5 text-ink-faint">transpose</span>
            <button
              onClick={() => setTransposeOffset((o) => o - 1)}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:border-accent-dim hover:text-ink"
            >
              −
            </button>
            <span className="w-6 text-center text-ink-soft">{transposeOffset > 0 ? `+${transposeOffset}` : transposeOffset}</span>
            <button
              onClick={() => setTransposeOffset((o) => o + 1)}
              className="rounded-full border border-line px-2 py-1 text-ink-soft hover:border-accent-dim hover:text-ink"
            >
              +
            </button>
            {transposeOffset !== 0 && (
              <button onClick={() => setTransposeOffset(0)} className="ml-0.5 text-ink-faint hover:text-ink">
                reset
              </button>
            )}
          </div>

          <div className="hidden h-5 w-px bg-line lg:block" />

          <div className="hidden items-center gap-1.5 text-xs lg:flex">
            <button
              onClick={docHistory.undo}
              disabled={!docHistory.canUndo}
              className="rounded-full border border-line px-2.5 py-1 text-ink-soft hover:border-accent-dim hover:text-ink disabled:opacity-30"
            >
              undo
            </button>
            <button
              onClick={docHistory.redo}
              disabled={!docHistory.canRedo}
              className="rounded-full border border-line px-2.5 py-1 text-ink-soft hover:border-accent-dim hover:text-ink disabled:opacity-30"
            >
              redo
            </button>
          </div>

          <div className="hidden h-5 w-px bg-line lg:block" />

          {saveStatus === 'failed' && <button className="text-xs text-danger" onClick={requestSave}>save failed · retry</button>}
          <span className="hidden w-14 text-xs text-ink-faint lg:inline">
            {saveStatus === 'saving' ? 'saving…' : saveStatus === 'saved' ? 'saved' : ''}
          </span>
          <button
            onClick={() => downloadSongPdf(song, `${slugify(song.title)}.pdf`, transposeOffset)}
            className="hidden rounded-full border border-line px-2.5 py-1 text-xs text-ink-soft hover:border-accent-dim hover:text-ink lg:inline-block"
          >
            export pdf
          </button>
          <button
            onClick={() => downloadTextFile(`${slugify(song.title)}.cho`, songToChordPro(song))}
            title="ChordPro text format, for other chord-chart apps"
            className="hidden text-xs text-ink-faint hover:text-ink lg:inline"
          >
            .cho
          </button>
          <button
            onClick={() => setConfirmingDelete(true)}
            className="hidden rounded-full border border-line px-2.5 py-1 text-xs text-ink-faint hover:border-danger hover:text-danger lg:inline-block"
          >
            delete song
          </button>
        </div>
      </header>

      <main ref={sheet} className="song-sheet px-4 py-8 sm:px-6">
        <div className="flex flex-col lg:grid lg:grid-cols-[minmax(210px,250px)_minmax(0,42rem)_minmax(220px,260px)] lg:justify-center lg:gap-6 xl:gap-12">
          <div className={`order-2 mt-10 lg:order-1 lg:mt-0 lg:block ${showDetails ? 'block' : 'hidden'}`}>
            <div className="flex flex-col gap-4 lg:sticky lg:top-24">
              <ChordChartPanel names={chordNames} song={song} ownerVoicings={ownerVoicings} />
              <StrummingPatternsPanel
                patterns={song.strummingPatterns}
                onChange={(strummingPatterns) => editSong(song.id, { strummingPatterns })}
              />
            </div>
          </div>

          <div className="order-1 mx-auto w-full max-w-2xl lg:order-2 lg:mx-0">
            <div className="mb-8 flex items-center gap-5">
              <RecordDisc id={song.id} />
              <div className="min-w-0 flex-1">
                <input
                  value={titleDraft}
                  onBlur={requestSave}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  placeholder="song title"
                  className="font-display mb-1 w-full rounded-xl px-2 border-none bg-transparent text-4xl sm:text-5xl font-bold text-ink outline-none placeholder-ink-faint"
                />
                <input
                  value={artistDraft}
                  onBlur={requestSave}
                  onChange={(e) => setArtistDraft(e.target.value)}
                  placeholder="artist"
                  className="w-full rounded-xl px-2 border-none bg-transparent text-sm text-ink-soft outline-none placeholder-ink-faint"
                />
              </div>
            </div>

            <button
              onClick={() => setShowDetails((v) => !v)}
              className="mb-4 text-xs text-ink-faint hover:text-ink lg:hidden"
            >
              {showDetails ? '▴ hide song details' : '▾ show song details'}
            </button>

            <div className={`mb-10 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid ${showDetails ? 'grid' : 'hidden'}`}>
              <TuningPicker
                tuning={song.tuning}
                capo={song.capo}
                onChangeTuning={(tuning) => editSong(song.id, { tuning })}
                onChangeCapo={(capo) => editSong(song.id, { capo })}
              />
              <RepertoirePanel
                song={song}
                collections={libraryFolders(collections)}
                onChangeStatus={(status) => editSong(song.id, { status })}
                onToggleCollection={async id => {
                  const collectionId = id === FAVORITES ? (await addCollection(FAVORITES)).id : id;
                  const has = song.collectionIds.includes(collectionId);
                  await editSong(song.id, {
                    collectionIds: has ? song.collectionIds.filter(item => item !== collectionId) : [...song.collectionIds, collectionId],
                  });
                }}
                onChangeShare={(patch) => editSong(song.id, patch)}
              />
            </div>

            <div ref={containerRef} className={`relative ${annotations.length || addingComment ? 'min-h-[45dvh] pb-24' : blocks.length ? 'min-h-60' : ''}`}>
              {blocks.map((block) => (
                <div key={block.id} data-block-id={block.id}>
                  {block.type === 'lyric' && (
                    <LyricLineBlock
                      block={block}
                      onChange={updateBlock}
                      onDelete={() => deleteBlock(block.id)}
                      onAddChord={(insertAt, rect) => setOpenPopover({ kind: 'lyric', blockId: block.id, chordId: uuidv4(), insertAt, rect })}
                      onChordClick={(chord, rect) => setOpenPopover({ kind: 'lyric', blockId: block.id, chordId: chord.id, rect })}
                      transposeOffset={transposeOffset}
                      autoFocus={block.id === newestBlockId}
                    />
                  )}
                  {block.type === 'chordBars' && (
                    <ChordBarsBlockEditor
                      block={block}
                      transposeOffset={transposeOffset}
                      onChange={updateBlock}
                      onDelete={() => deleteBlock(block.id)}
                      onChordClick={(barIndex, chordIndex, rect) => setOpenPopover({ kind: 'bar', blockId: block.id, barIndex, chordIndex, rect })}
                    />
                  )}
                  {block.type === 'tab' && (
                    <TabBlockEditor block={block} tuning={song.tuning} onChange={updateBlock} onDelete={() => deleteBlock(block.id)} />
                  )}
                  {block.type === 'picking' && (
                    <PickingPatternBlockEditor
                      block={block}
                      patterns={patterns}
                      transposeOffset={transposeOffset}
                      onChange={updateBlock}
                      onDelete={() => deleteBlock(block.id)}
                      onCreatePattern={addPattern}
                      onChordClick={(rect) => setOpenPopover({ kind: 'picking', blockId: block.id, rect })}
                    />
                  )}
                  {block.type === 'section' && (
                    <SectionLabelBlockEditor block={block} onChange={updateBlock} onDelete={() => deleteBlock(block.id)} />
                  )}
                </div>
              ))}

              <AnnotationLayer
                containerRef={containerRef}
                annotations={annotations}
                onChange={updateAnnotations}
                active={addingComment}
                onPlaced={() => setAddingComment(false)}
                visible
                layoutVersion={blocks.length}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs [&>button]:rounded-full [&>button]:border [&>button]:border-line [&>button]:px-3 [&>button]:py-2">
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
          </div>

          <aside className={`order-3 mt-10 lg:mt-0 lg:block ${showDetails ? 'block' : 'hidden'}`}>
            <div className="flex flex-col gap-4 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-line bg-panel p-4">
                <button
                  onClick={() => setAddingComment((v) => !v)}
                  className={`w-full rounded-full border px-3 py-2 text-xs font-medium ${
                    addingComment ? 'border-accent bg-panel-2 text-ink' : 'border-line text-ink-soft hover:border-accent-dim hover:text-ink'
                  }`}
                >
                  {addingComment ? 'tap the song to place · cancel' : '+ add comment'}
                </button>
              </div>

              <VoiceMemoPanel songId={song.id} memos={song.voiceMemos} onChange={(voiceMemos) => editSong(song.id, { voiceMemos })} />

              <div className="rounded-2xl border border-line bg-panel p-4">
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-faint">notes</div>
                <textarea
                  value={notesDraft}
                  onBlur={requestSave}
                  onChange={e => setNotesDraft(e.target.value)}
                  placeholder="anything you want to remember about this song…"
                  className="h-28 w-full resize-none rounded-xl border border-line bg-panel-2 p-2.5 text-xs text-ink outline-none placeholder-ink-faint"
                />
              </div>
            </div>
          </aside>
        </div>
      </main>

      {openPopover && openChordInfo && (
        <ChordPopover
          anchorRect={openPopover.rect}
          name={openDisplayName}
          voicing={resolveVoicing(openDisplayName, { song, ownerVoicings })}
          tuning={song.tuning}
          readOnly={transposeOffset !== 0}
          onRename={name => {
            setRecentChords(previous => [name, ...previous.filter(n => n !== name)].slice(0, 7));
            openChordInfo.rename(name);
          }}
          onDelete={() => {
            openChordInfo.remove();
            setOpenPopover(null);
          }}
          onClose={() => setOpenPopover(null)}
          songChords={[...new Set([...recentChords.filter(n => chordNames.includes(n)), ...chordNames])]}
          library={ownerVoicings}
          onSaveVoicing={handleSaveVoicing}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          message={`delete "${song.title || 'untitled song'}"? this can't be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  );
}
