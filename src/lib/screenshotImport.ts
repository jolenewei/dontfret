import { createWorker } from 'tesseract.js';
import { v4 as uuidv4 } from 'uuid';
import type { ImportedSongData } from './chordpro/import';
import type { AnchoredChord, Block, ChordBarsBlock, LyricBlock, SectionLabelBlock } from '../types';

const CHORD_RE = /^[A-G][#b]?(maj|min|m|sus|dim|aug|add|[0-9/])*$/;
const SECTION_KEYWORDS = ['verse', 'chorus', 'bridge', 'intro', 'outro', 'pre-chorus', 'prechorus'];

interface OcrWord {
  text: string;
  x0: number;
  x1: number;
}
interface OcrLine {
  words: OcrWord[];
  y0: number;
}

function isChordLine(line: OcrLine): boolean {
  const words = line.words.filter((w) => w.text.trim());
  if (words.length === 0) return false;
  return words.every((w) => CHORD_RE.test(w.text.trim()));
}

function isSectionLine(line: OcrLine): boolean {
  const text = line.words
    .map((w) => w.text)
    .join(' ')
    .trim()
    .toLowerCase();
  return SECTION_KEYWORDS.some((kw) => text.startsWith(kw));
}

// Screenshot import (spec §13, OCR path): Tesseract OCR + a positional
// parser. Maps each chord word's x-position to the nearest word on the
// lyric line below it — the same "chords float above specific syllables"
// model as everywhere else, just derived from pixel coordinates instead
// of the editor's drag.
export async function importScreenshotViaOCR(file: File): Promise<ImportedSongData> {
  const worker = await createWorker('eng');
  let ocrLines: OcrLine[];
  try {
    const { data } = await worker.recognize(file, {}, { blocks: true });
    const rawLines = (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((p) => p.lines));
    ocrLines = rawLines
      .sort((a, b) => a.bbox.y0 - b.bbox.y0)
      .map((line) => ({
        y0: line.bbox.y0,
        words: line.words.map((w) => ({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1 })),
      }));
  } finally {
    await worker.terminate();
  }

  const blocks: Block[] = [];
  let order = 0;
  let i = 0;

  while (i < ocrLines.length) {
    const line = ocrLines[i];
    if (line.words.length === 0) {
      i += 1;
      continue;
    }

    if (isSectionLine(line)) {
      const label = line.words.map((w) => w.text).join(' ').trim();
      blocks.push({ id: uuidv4(), order: order++, type: 'section', label } satisfies SectionLabelBlock);
      i += 1;
      continue;
    }

    if (isChordLine(line)) {
      const nextLine = ocrLines[i + 1];
      if (nextLine && nextLine.words.length > 0 && !isChordLine(nextLine)) {
        // chord line + lyric line below → anchored chords
        let text = '';
        const wordStarts: { start: number; x0: number }[] = [];
        for (const w of nextLine.words) {
          if (text.length > 0) text += ' ';
          wordStarts.push({ start: text.length, x0: w.x0 });
          text += w.text;
        }
        const chords: AnchoredChord[] = line.words
          .filter((w) => w.text.trim())
          .map((chordWord) => {
            const nearest = wordStarts.reduce((best, cur) =>
              Math.abs(cur.x0 - chordWord.x0) < Math.abs(best.x0 - chordWord.x0) ? cur : best
            );
            return { id: uuidv4(), name: chordWord.text.trim(), charIndex: nearest.start };
          });
        blocks.push({ id: uuidv4(), order: order++, type: 'lyric', text, chords } satisfies LyricBlock);
        i += 2;
        continue;
      }

      // isolated chord line → bars, one per chord
      const bars = line.words.filter((w) => w.text.trim()).map((w) => ({ chords: [w.text.trim()] }));
      blocks.push({ id: uuidv4(), order: order++, type: 'chordBars', bars } satisfies ChordBarsBlock);
      i += 1;
      continue;
    }

    // plain lyric line, no chords above it
    const text = line.words.map((w) => w.text).join(' ');
    blocks.push({ id: uuidv4(), order: order++, type: 'lyric', text, chords: [] } satisfies LyricBlock);
    i += 1;
  }

  return {
    title: 'imported song',
    artist: null,
    key: null,
    bpm: null,
    capo: 0,
    tuning: { name: 'Standard', openNotes: ['E', 'A', 'D', 'G', 'B', 'E'] },
    blocks,
  };
}
