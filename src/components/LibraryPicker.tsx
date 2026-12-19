import { useLayoutEffect, useId, useRef, useState } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: { id: T; name: string }[];
  onChange: (id: T) => void;
}

export function LibraryPicker<T extends string>({ label, value, options, onChange }: Props<T>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selected = options.find(option => option.id === value);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = panel.current;
    if (menu && menu.getBoundingClientRect().left < 12) {
      menu.style.left = '0';
      menu.style.right = 'auto';
    }
    panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !trigger.current?.parentElement?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (event.key === 'Escape') close();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (!open) return setOpen(true);
      const items = Array.from(panel.current?.querySelectorAll('button') ?? []);
      const index = items.findIndex(item => item === document.activeElement);
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }}>
      <button
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${selected?.name}`}
        onClick={() => setOpen(!open)}
        className="flex max-w-40 items-center gap-2 rounded-lg px-2 py-2 text-ink-soft hover:text-accent aria-expanded:bg-accent-soft aria-expanded:text-accent"
      >
        <span className="truncate">{selected?.name}</span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4">
          <path d="M2 4.5 6 8l4-3.5" />
        </svg>
      </button>
      {open && (
        <div ref={panel} id={id} role="group" aria-label={label}
          className="absolute right-0 top-full z-10 mt-1 max-h-60 w-44 overflow-auto rounded-xl border border-line-soft bg-white p-1 shadow-lg shadow-black/10">
          {options.map(option => (
            <button
              key={option.id}
              aria-pressed={option.id === value}
              onClick={() => { onChange(option.id); close(); }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-ink-soft hover:bg-panel-2 focus-visible:-outline-offset-2 aria-pressed:bg-accent-soft aria-pressed:text-accent"
            >
              <span className="wrap-anywhere">{option.name}</span>
              {option.id === value && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
