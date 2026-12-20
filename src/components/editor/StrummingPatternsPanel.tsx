import { useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { StrummingPattern } from '../../types';

interface Props {
  patterns: StrummingPattern[];
  onChange: (patterns: StrummingPattern[]) => void;
}

export function StrummingPatternsPanel({ patterns, onChange }: Props) {
  const patternInput = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState('');
  const [pattern, setPattern] = useState('');

  function addPattern() {
    const trimmed = pattern.trim();
    if (!trimmed) return;
    onChange([...patterns, { id: uuidv4(), label: label.trim() || 'pattern', pattern: trimmed }]);
    setLabel('');
    setPattern('');
  }

  function removePattern(id: string) {
    onChange(patterns.filter((p) => p.id !== id));
  }

  function insertStroke(symbol: string) {
    setPattern((p) => (p ? `${p} ${symbol}` : symbol));
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-faint">strumming patterns</div>

      {patterns.length === 0 ? (
        <p className="mb-3 text-xs text-ink-faint">none yet</p>
      ) : (
        <div className="mb-3 flex flex-col gap-2">
          {patterns.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-[11px] text-ink-faint">{p.label}</p>
                <p className="truncate font-mono text-sm text-ink">{p.pattern}</p>
              </div>
              <button onClick={() => removePattern(p.id)} className="shrink-0 text-ink-faint hover:text-danger">
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (pattern.trim()) addPattern();
            else patternInput.current?.focus();
          }}
          placeholder="label (e.g. verse)"
          className="rounded-xl border border-line bg-panel-2 px-2.5 py-1.5 text-xs text-ink outline-none placeholder-ink-faint"
        />
        <div className="flex items-center gap-1.5">
          <input
            ref={patternInput}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) addPattern();
            }}
            placeholder="D D U U D U"
            className="min-w-0 flex-1 rounded-xl border border-line bg-panel-2 px-2.5 py-1.5 font-mono text-xs text-ink outline-none placeholder-ink-faint"
          />
          <button
            onClick={() => insertStroke('↓')}
            className="rounded-lg border border-line px-2 py-1.5 text-xs text-ink-soft hover:text-ink"
          >
            ↓
          </button>
          <button
            onClick={() => insertStroke('↑')}
            className="rounded-lg border border-line px-2 py-1.5 text-xs text-ink-soft hover:text-ink"
          >
            ↑
          </button>
        </div>
        <button
          onClick={addPattern}
          className="mt-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft hover:border-accent-dim hover:text-ink"
        >
          + add pattern
        </button>
      </div>
    </div>
  );
}
