import type { ChordBarsBlock, LyricBlock, Song, TabBlock } from '../../types';

// Hand-written serializer (spec §19) — the format is entirely ours to
// define, so there's no benefit to routing it through chordsheetjs's
// Song/SongBuilder API. Parsing (import.ts) is the part worth a mature
// library, since it has to tolerate arbitrary third-party ChordPro.
export function songToChordPro(song: Song): string {
  const lines: string[] = [];
  lines.push(`{title: ${song.title || 'untitled song'}}`);
  if (song.artist) lines.push(`{artist: ${song.artist}}`);
  if (song.key) lines.push(`{key: ${song.key}}`);
  if (song.bpm) lines.push(`{tempo: ${song.bpm}}`);
  lines.push(`{capo: ${song.capo}}`);
  lines.push(`{tuning: ${song.tuning.openNotes.join(' ')}}`);
  lines.push('');

  let openSection = false;
  for (const block of song.blocks) {
    switch (block.type) {
      case 'section':
        if (openSection) lines.push('{end_of_verse}');
        lines.push(`{start_of_verse: ${block.label}}`);
        openSection = true;
        break;
      case 'lyric':
        lines.push(lyricBlockToLine(block));
        break;
      case 'chordBars':
        lines.push('{comment: chordbars}');
        lines.push(chordBarsBlockToLine(block));
        break;
      case 'tab':
        lines.push(...tabBlockToLines(block, song.tuning.openNotes));
        break;
      case 'picking':
        // No native ChordPro representation for fingerpicking patterns —
        // exported as a descriptive comment only (not reconstructed on
        // import; see import.ts).
        lines.push(`{comment: picking pattern${block.overChord ? ` over ${block.overChord}` : ''}}`);
        break;
    }
    lines.push('');
  }
  if (openSection) lines.push('{end_of_verse}');

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function lyricBlockToLine(block: LyricBlock): string {
  if (block.chords.length === 0) return block.text;
  const sorted = [...block.chords].sort((a, b) => a.charIndex - b.charIndex);
  let result = '';
  let cursor = 0;
  for (const chord of sorted) {
    const idx = Math.min(Math.max(chord.charIndex, cursor), block.text.length);
    result += block.text.slice(cursor, idx);
    result += `[${chord.name}]`;
    cursor = idx;
  }
  result += block.text.slice(cursor);
  return result;
}

function chordBarsBlockToLine(block: ChordBarsBlock): string {
  return '| ' + block.bars.map((bar) => bar.chords.map((c) => `[${c}]`).join(' ')).join(' | ') + ' |';
}

// Tab lines are stored low(6th)→high(1st), same convention as tuning —
// but displayed/exported high(1st)→low(6th), the standard tab reading
// order (spec §7: labels derive from tuning, never hardcoded EADGBE).
function tabBlockToLines(block: TabBlock, openNotes: string[]): string[] {
  const displayOrder = [5, 4, 3, 2, 1, 0];
  const lines = ['{start_of_tab}'];
  for (const i of displayOrder) {
    lines.push(`${openNotes[i]}|${block.lines[i] ?? ''}`);
  }
  lines.push('{end_of_tab}');
  return lines;
}

export function exportAllSongs(songs: Song[]): string {
  return songs.map(songToChordPro).join('\n\n');
}
