import { ChordProParser, ChordLyricsPair, Literal, Tag } from 'chordsheetjs';
import { v4 as uuidv4 } from 'uuid';
import { STANDARD_TUNING } from '../../types';
import type { AnchoredChord, Block, ChordBarsBlock, LyricBlock, SectionLabelBlock, TabBlock, Tuning } from '../../types';

export interface ImportedSongData {
  title: string;
  artist: string | null;
  key: string | null;
  bpm: number | null;
  capo: number;
  tuning: Tuning;
  blocks: Block[];
}

function findMetaTag(lines: { items: unknown[] }[], name: string): string | null {
  for (const line of lines) {
    for (const item of line.items) {
      if (item instanceof Tag && item.name === name) return item.value || null;
    }
  }
  return null;
}

function finalizeTab(rawLines: string[], order: number): TabBlock {
  // rawLines arrive high(1st)→low(6th) (see export.ts); storage is
  // low(6th)→high(1st), matching the tuning array convention everywhere else.
  const lines = ['', '', '', '', '', ''];
  const displayOrder = [5, 4, 3, 2, 1, 0];
  rawLines.slice(0, 6).forEach((raw, i) => {
    const afterPipe = raw.includes('|') ? raw.slice(raw.indexOf('|') + 1) : raw;
    lines[displayOrder[i] ?? i] = afterPipe;
  });
  return { id: uuidv4(), order, type: 'tab', lines };
}

function parseChordBarsLine(raw: string, order: number): ChordBarsBlock {
  const bars = raw
    .split('|')
    .map((segment) => [...segment.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))
    .filter((chords) => chords.length > 0)
    .map((chords) => ({ chords }));
  return { id: uuidv4(), order, type: 'chordBars', bars };
}

// Uses chordsheetjs's ChordProParser (mature, handles arbitrary
// third-party ChordPro) then maps its AST onto our block model. The
// `{comment: chordbars}` marker (emitted by export.ts) round-trips our
// own ChordBarsBlock exactly; anything else with no ChordLyricsPair
// content (metadata directives, the picking-pattern comment fallback)
// is skipped rather than misread as an empty lyric line.
export function chordProToSongData(text: string): ImportedSongData {
  const song = new ChordProParser().parse(text);

  const title = findMetaTag(song.lines, 'title') ?? 'imported song';
  const artist = findMetaTag(song.lines, 'artist');
  const key = findMetaTag(song.lines, 'key');
  const tempoRaw = findMetaTag(song.lines, 'tempo');
  const bpm = tempoRaw ? Number(tempoRaw) : null;
  const capoRaw = findMetaTag(song.lines, 'capo');
  const capo = capoRaw ? Number(capoRaw) : 0;
  const tuningRaw = findMetaTag(song.lines, 'tuning');
  const tuning: Tuning = tuningRaw ? { name: 'Custom', openNotes: tuningRaw.trim().split(/\s+/) } : STANDARD_TUNING;

  const blocks: Block[] = [];
  let order = 0;
  let tabLines: string[] | null = null;
  let pendingChordBars = false;

  for (const line of song.lines) {
    if (line.type === 'tab') {
      const literalItem = line.items.find((i) => i instanceof Literal) as Literal | undefined;
      if (literalItem) {
        tabLines ??= [];
        tabLines.push(literalItem.string);
      }
      continue;
    }
    if (tabLines) {
      blocks.push(finalizeTab(tabLines, order++));
      tabLines = null;
    }

    const sectionTag = line.items.find((i) => i instanceof Tag && i.isSectionStart()) as Tag | undefined;
    if (sectionTag) {
      blocks.push({ id: uuidv4(), order: order++, type: 'section', label: sectionTag.value || 'section' } satisfies SectionLabelBlock);
      continue;
    }
    if (line.items.some((i) => i instanceof Tag && i.isSectionEnd())) continue;

    const commentTag = line.items.find((i) => i instanceof Tag && i.isComment()) as Tag | undefined;
    if (commentTag) {
      if (commentTag.value.trim() === 'chordbars') pendingChordBars = true;
      continue;
    }

    const pairs = line.items.filter((i): i is ChordLyricsPair => i instanceof ChordLyricsPair);
    if (pairs.length === 0) continue;

    if (pendingChordBars) {
      pendingChordBars = false;
      const raw = pairs.map((p) => (p.chords ? `[${p.chords}]` : '') + (p.lyrics ?? '')).join('');
      blocks.push(parseChordBarsLine(raw, order++));
      continue;
    }

    let lineText = '';
    const chords: AnchoredChord[] = [];
    for (const pair of pairs) {
      if (pair.chords) chords.push({ id: uuidv4(), name: pair.chords, charIndex: lineText.length });
      lineText += pair.lyrics ?? '';
    }
    if (chords.length > 0 || lineText.trim().length > 0) {
      blocks.push({ id: uuidv4(), order: order++, type: 'lyric', text: lineText, chords } satisfies LyricBlock);
    }
  }
  if (tabLines) blocks.push(finalizeTab(tabLines, order++));

  return { title, artist, key, bpm, capo, tuning, blocks };
}
