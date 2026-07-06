import { jsPDF } from 'jspdf';
import type { Song } from '../../types';
import { transposeChordName } from '../chordEngine/chordName';

const MARGIN = 48;
const LINE_HEIGHT = 16;
const CHORD_LINE_HEIGHT = 12;
const BLOCK_GAP = 6;
const BODY_FONT_SIZE = 11;
const CHAR_WIDTH = BODY_FONT_SIZE * 0.6; // Courier is truly monospace at this ratio

// Client-side only — no server/API involved, so this stays free to run
// as often as the user wants (spec's cost-consciousness applies to paid
// APIs, not local rendering).
export function songToPdf(song: Song, transposeOffset = 0): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - MARGIN * 2;
  let y = MARGIN;

  function ensureSpace(next: number) {
    if (y + next > pageHeight - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  }

  function setBody() {
    doc.setFont('courier', 'normal');
    doc.setFontSize(BODY_FONT_SIZE);
    doc.setTextColor(20);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(20);
  doc.text(song.title || 'untitled song', MARGIN, y);
  y += 24;

  if (song.artist) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(110);
    doc.text(song.artist, MARGIN, y);
    y += 18;
  }

  const metaParts: string[] = [`tuning: ${song.tuning.name.toLowerCase()}`];
  if (song.capo > 0) metaParts.push(`capo ${song.capo}`);
  if (song.key) metaParts.push(`key ${song.key}`);
  if (song.bpm) metaParts.push(`${song.bpm} bpm`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(140);
  doc.text(metaParts.join('   ·   '), MARGIN, y);
  y += 26;

  setBody();

  for (const block of song.blocks) {
    ensureSpace(LINE_HEIGHT);

    switch (block.type) {
      case 'section': {
        y += 8;
        ensureSpace(LINE_HEIGHT);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(20);
        doc.text(block.label.toUpperCase(), MARGIN, y);
        y += LINE_HEIGHT + 2;
        setBody();
        break;
      }

      case 'lyric': {
        if (block.chords.length > 0) {
          ensureSpace(CHORD_LINE_HEIGHT);
          doc.setTextColor(103, 68, 179);
          for (const chord of block.chords) {
            const name = transposeOffset ? transposeChordName(chord.name, transposeOffset) : chord.name;
            const x = MARGIN + Math.min(chord.charIndex, 300) * CHAR_WIDTH;
            doc.text(name, x, y);
          }
          doc.setTextColor(20);
          y += CHORD_LINE_HEIGHT;
        }
        ensureSpace(LINE_HEIGHT);
        const wrapped = doc.splitTextToSize(block.text || ' ', contentWidth);
        for (const line of wrapped) {
          ensureSpace(LINE_HEIGHT);
          doc.text(line, MARGIN, y);
          y += LINE_HEIGHT;
        }
        break;
      }

      case 'chordBars': {
        const names = block.bars.map((bar) =>
          bar.chords.map((c) => (transposeOffset ? transposeChordName(c, transposeOffset) : c)).join(' ')
        );
        const line = '| ' + names.join(' | ') + ' |';
        ensureSpace(LINE_HEIGHT);
        doc.text(line, MARGIN, y);
        y += LINE_HEIGHT;
        break;
      }

      case 'tab': {
        const displayOrder = [5, 4, 3, 2, 1, 0];
        for (const i of displayOrder) {
          ensureSpace(LINE_HEIGHT);
          doc.text(`${song.tuning.openNotes[i]}|${block.lines[i] ?? ''}`, MARGIN, y);
          y += LINE_HEIGHT;
        }
        break;
      }

      case 'picking': {
        ensureSpace(LINE_HEIGHT);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(10);
        doc.setTextColor(140);
        const overChord = block.overChord
          ? transposeOffset
            ? transposeChordName(block.overChord, transposeOffset)
            : block.overChord
          : null;
        doc.text(`picking pattern${overChord ? ` over ${overChord}` : ''}`, MARGIN, y);
        y += LINE_HEIGHT;
        setBody();
        break;
      }
    }

    y += BLOCK_GAP;
  }

  return doc;
}

export function downloadSongPdf(song: Song, filename: string, transposeOffset = 0): void {
  songToPdf(song, transposeOffset).save(filename);
}
