import { useRef, useState } from 'react';
import type { Tuning } from '../../types';
import { shapeBase } from '../../lib/chordEngine/library';

interface Props {
  tuning: Tuning;
  frets: number[];
  onChange: (frets: number[]) => void;
}

export function FretGridEditor({ tuning, frets, onChange }: Props) {
  const [base, setBase] = useState(() => shapeBase(frets));
  const drag = useRef<{ string: number; fret: number; original: number[]; pointer: number } | null>(null);

  function setString(index: number, value: number) {
    onChange(frets.map((f, i) => i === index ? value : f));
  }

  function draw(event: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const box = event.currentTarget.getBoundingClientRect();
    const string = Math.min(5, Math.max(0, Math.floor((event.clientX - box.left) * 6 / box.width)));
    const fret = base + Math.min(3, Math.max(0, Math.floor((event.clientY - box.top) * 4 / box.height)));
    const next = [...start.original];
    if (fret === start.fret && string !== start.string) {
      const first = Math.min(start.string, string);
      const last = Math.max(start.string, string);
      for (let i = first; i <= last; i++) next[i] = fret;
    } else {
      if (next[start.string] === start.fret) next[start.string] = 0;
      next[string] = string === start.string && fret === start.fret && start.original[string] === fret ? 0 : fret;
    }
    onChange(next);
  }

  return (
    <div className="mx-auto w-full max-w-64">
      <div className="flex items-center justify-between text-xs">
        <button aria-label="lower frets" className="px-3 text-xl disabled:opacity-30" disabled={base <= 1 || frets.includes(base + 3)} onClick={() => setBase(base - 1)}>‹</button>
        frets {base}–{base + 3}
        <button aria-label="higher frets" className="px-3 text-xl disabled:opacity-30" disabled={base >= 19 || frets.includes(base)} onClick={() => setBase(base + 1)}>›</button>
      </div>
      <div className="grid grid-cols-6">
        {frets.map((f, i) => (
          <button key={i} className="h-9 text-sm text-ink-soft" aria-label={`string ${6-i}, ${f === -1 ? 'muted' : f === 0 ? 'open' : tuning.openNotes[i]}`}
            onClick={() => setString(i, f === -1 ? 0 : -1)}>
            {f === -1 ? '×' : f === 0 ? '○' : tuning.openNotes[i]}
          </button>
        ))}
      </div>
      <div className="relative grid touch-none select-none grid-cols-6"
        onPointerMove={draw}
        onPointerUp={e => { draw(e); drag.current = null; }}
        onPointerCancel={() => { if (drag.current) onChange(drag.current.original); drag.current = null; }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 240 160" preserveAspectRatio="none" stroke="currentColor">
          {frets.map((_, i) => <path key={i} d={`M${20+i*40} 0v160`} />)}
          {[0,1,2,3,4].map(i => <path key={i} strokeWidth={!i && base === 1 ? 5 : 1} d={`M20 ${i*40}h200`} />)}
        </svg>
        {Array.from({ length: 24 }, (_, cell) => {
          const string = cell % 6;
          const fret = base + Math.floor(cell / 6);
          const active = frets[string] === fret;
          return (
            <button key={cell} aria-label={`string ${6-string} fret ${fret}`} aria-pressed={active}
              className="relative grid h-10 place-items-center rounded-lg hover:bg-accent/5"
              onPointerDown={e => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { string, fret, original: frets, pointer: e.pointerId };
                setString(string, fret);
              }}
              onClick={e => { if (!e.detail) setString(string, active ? 0 : fret); }}>
              {active && <span className="size-5 rounded-full bg-accent" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-xs leading-5 text-ink-soft">tap or drag a dot · slide across for a barre<br />tap above a string for open ○ or muted ×</p>
    </div>
  );
}
