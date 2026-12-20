import { useState } from 'react';

const roots = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const common = [...roots, ...roots.map(root => root + 'm')];
const catalog = [...roots, 'C#', 'Db', 'D#', 'Eb', 'F#', 'Gb', 'G#', 'Ab', 'A#', 'Bb']
  .flatMap(root => ['', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4'].map(suffix => root + suffix));

interface Props {
  songChords: string[];
  saved: string[];
  onChoose: (name: string) => void;
  onDraw: (name: string) => void;
}

export function ChordPicker({ songChords, saved, onChoose, onDraw }: Props) {
  const [query, setQuery] = useState('');
  const term = query.trim();
  const names = [...new Set([...songChords, ...saved, ...catalog])];
  const matches = names.filter(n => n.toLowerCase().startsWith(term.toLowerCase()));
  const typed = term.replace(/^[a-g]/, c => c.toUpperCase());
  const exact = names.includes(typed) ? typed : matches.find(n => n.toLowerCase() === term.toLowerCase()) ?? typed;

  function group(label: string, items: string[]) {
    if (!items.length) return null;
    return (
      <section className="mt-4">
        <h3 className="mb-1 text-xs text-ink-soft">{label}</h3>
        <div className="flex flex-wrap gap-1">
          {items.map(n => (
            <button key={n} onClick={() => onChoose(n)}
              className="min-h-9 min-w-9 max-w-full rounded-lg bg-panel-2 px-1 font-mono text-sm font-semibold wrap-anywhere text-accent hover:bg-accent-soft">{n}</button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      <input autoFocus type="search" aria-label="search chords" placeholder="search or type a chord…"
        className="w-full rounded-xl bg-panel-2 px-3 py-2 text-base"
        value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && term && !e.nativeEvent.isComposing) onChoose(exact); }} />
      {term ? group('results', [...new Set([exact, ...matches])]) : (
        <>
          {group('in this song', songChords)}
          {group('common chords', common.filter(n => !songChords.includes(n)))}
          {group('my chords', [...new Set(saved)].filter(n => !songChords.includes(n) && !common.includes(n)))}
        </>
      )}
      <button className="mt-4 w-full rounded-lg py-2 text-sm text-accent hover:bg-accent-soft" onClick={() => onDraw(exact)}>+ draw a chord</button>
    </>
  );
}
