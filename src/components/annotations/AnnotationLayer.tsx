import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Annotation } from '../../types';

interface Props {
  containerRef: RefObject<HTMLDivElement | null>;
  annotations: Annotation[];
  onChange?: (annotations: Annotation[]) => void; // omit for read-only (Play mode)
  active?: boolean; // click-anywhere-to-place mode (Edit mode only)
  onPlaced?: () => void; // called right after a comment is placed, to turn `active` back off
  visible: boolean;
  layoutVersion?: unknown; // bump (e.g. block count, font size) to force a remeasure
}

interface Rect {
  top: number;
  left: number;
}

const ORIGIN = { left: 0, top: 0 };

// Reads block positions straight from the DOM rather than trusting
// cached React state — called both by the background effect (for
// re-rendering existing comments on reflow) and, critically, at the
// moment of a placement click, so a click right after mount/reset
// never races a stale, not-yet-measured state.
function measureBlockRects(container: HTMLElement | null): Record<string, Rect> {
  if (!container) return {};
  const containerRect = container.getBoundingClientRect();
  const map: Record<string, Rect> = {};
  container.querySelectorAll('[data-block-id]').forEach((el) => {
    const id = el.getAttribute('data-block-id');
    if (!id) return;
    const rect = el.getBoundingClientRect();
    map[id] = { top: rect.top - containerRect.top, left: rect.left - containerRect.left };
  });
  return map;
}

function findAnchorBlockId(rects: Record<string, Rect>, y: number): string | null {
  let bestId: string | null = null;
  let bestTop = -Infinity;
  for (const [id, rect] of Object.entries(rects)) {
    if (rect.top <= y && rect.top > bestTop) {
      bestTop = rect.top;
      bestId = id;
    }
  }
  return bestId ?? Object.keys(rects)[0] ?? null;
}

// Comments are anchored to a block (anchorBlockId) with an offset
// relative to that block's current position — never absolute canvas
// coordinates — so they move with the content when the page reflows
// (spec §10).
export function AnnotationLayer({ containerRef, annotations, onChange, active, onPlaced, visible, layoutVersion }: Props) {
  const [blockRects, setBlockRects] = useState<Record<string, Rect>>({});
  const [open, setOpen] = useState<Annotation | null>(null);
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [moving, setMoving] = useState<(Rect & { id: string }) | null>(null);
  const drag = useRef<{
    pointerId: number; id: string;
    startX: number; startY: number; clientX: number; clientY: number;
    grabX: number; grabY: number; width: number; height: number;
    frame: number;
  } | null>(null);
  const suppressClick = useRef(false);

  useLayoutEffect(() => () => {
    if (drag.current) cancelAnimationFrame(drag.current.frame);
  }, []);

  // Work in sheet coordinates while dragging. Only resolve the new block
  // once, at drop, so crossing a line never changes the grab point.
  function positionInSheet(d: NonNullable<typeof drag.current>, sheet: HTMLElement) {
    const box = sheet.getBoundingClientRect();
    return {
      left: Math.max(0, Math.min(d.clientX - box.left - d.grabX, box.width - d.width)),
      top: Math.max(0, Math.min(d.clientY - box.top - d.grabY, box.height - d.height)),
    };
  }

  function followPointer() {
    const d = drag.current;
    const sheet = containerRef.current;
    if (!d || !sheet) return;
    const edge = 56;
    const header = Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0);
    const above = header + edge - d.clientY;
    const below = d.clientY - (window.innerHeight - edge);
    const bounds = sheet.getBoundingClientRect();
    const step = above > 0 ? -Math.min(above / 4, 16, Math.max(0, header - bounds.top))
      : below > 0 ? Math.min(below / 4, 16, Math.max(0, bounds.bottom - window.innerHeight)) : 0;
    const before = window.scrollY;
    if (step) window.scrollBy(0, step);
    setMoving({ id: d.id, ...positionInSheet(d, sheet) });
    d.frame = window.scrollY !== before ? requestAnimationFrame(followPointer) : 0;
  }

  function endDrag(e: React.PointerEvent<HTMLButtonElement>, comment?: Annotation) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    cancelAnimationFrame(d.frame);
    drag.current = null;
    setMoving(null);
    if (comment && suppressClick.current && containerRef.current) {
      d.clientX = e.clientX;
      d.clientY = e.clientY;
      const point = positionInSheet(d, containerRef.current);
      save(atPoint(comment, point.left, point.top));
    }
  }

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    function measure() { setBlockRects(measureBlockRects(container)); }
    measure();
    const pins = new ResizeObserver(entries => {
      setSizes(previous => {
        const next = { ...previous };
        for (const { target } of entries) {
          if (target instanceof HTMLButtonElement && target.dataset.pin) {
            next[target.dataset.pin] = { width: target.offsetWidth, height: target.offsetHeight };
          }
        }
        return next;
      });
    });
    container.querySelectorAll('[data-pin]').forEach(pin => pins.observe(pin));
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    container.querySelectorAll('[data-block-id]').forEach(block => observer.observe(block));
    return () => { pins.disconnect(); observer.disconnect(); };
  }, [containerRef, layoutVersion, visible, annotations]);

  function atPoint(comment: Annotation, x: number, y: number) {
    const container = containerRef.current!;
    const rects = measureBlockRects(container);
    const left = Math.max(0, Math.min(x, container.clientWidth - 32));
    const top = Math.max(0, Math.min(y, container.clientHeight - 32));
    const anchorBlockId = findAnchorBlockId(rects, top) ?? '';
    const anchor = rects[anchorBlockId] ?? ORIGIN;
    return { ...comment, anchorBlockId, offset: { x: left - anchor.left, y: top - anchor.top } };
  }

  function place(e: React.MouseEvent) {
    if (!onChange || !active || !containerRef.current || e.target !== e.currentTarget) return;
    const rect = containerRef.current.getBoundingClientRect();
    const comment: Annotation = { id: uuidv4(), kind: 'note', anchorBlockId: '', offset: { x: 0, y: 0 }, text: '' };
    setOpen(atPoint(comment, e.clientX - rect.left, e.clientY - rect.top));
    onPlaced?.();
  }

  function save(comment: Annotation) {
    const exists = annotations.some(a => a.id === comment.id);
    onChange?.(exists ? annotations.map(a => a.id === comment.id ? comment : a) : [...annotations, comment]);
    setOpen(null);
  }

  if (!visible) return null;
  const anchor = open && (blockRects[open.anchorBlockId] ?? ORIGIN);
  const existing = open && annotations.some(a => a.id === open.id);

  return (
    <div onClick={place} className={`absolute inset-0 z-10 ${active ? 'cursor-copy rounded-xl bg-accent/5' : 'pointer-events-none'}`}>
      {annotations.map(a => {
        const preview = moving?.id === a.id ? moving : null;
        const rect = blockRects[a.anchorBlockId] ?? ORIGIN;
        const left = preview?.left ?? rect.left + a.offset.x;
        const top = preview?.top ?? rect.top + a.offset.y;
        const size = sizes[a.id] ?? { width: 32, height: 32 };
        const inline = a.showText && a.text;
        return (
          <button key={a.id} data-pin={a.id} draggable={false}
            aria-label={`${onChange ? 'edit' : 'read'} comment: ${a.text || 'untitled'}`}
            title={a.text || 'comment'}
            className={`pointer-events-auto absolute grid place-items-center ${inline ? 'w-max max-w-[min(100%,14rem)] rounded-xl rounded-bl-sm px-3 py-2 text-left text-[13px] leading-5' : 'size-8 rounded-full'} border border-accent/25 bg-accent-soft text-accent shadow-sm hover:border-accent hover:bg-white ${onChange ? 'touch-none select-none cursor-grab active:cursor-grabbing' : ''}`}
            style={{
              left: `clamp(0px, ${left}px, 100% - ${size.width}px)`,
              top: `clamp(0px, ${top}px, 100% - ${size.height}px)`,
              zIndex: preview ? 1 : undefined,
            }}
            onClick={e => {
              if (!e.detail || !suppressClick.current) setOpen(a);
              suppressClick.current = false;
            }}
            onPointerDown={e => {
              if (!onChange || !e.isPrimary || e.button !== 0) return;
              e.preventDefault();
              const box = e.currentTarget.getBoundingClientRect();
              suppressClick.current = false;
              drag.current = {
                pointerId: e.pointerId, id: a.id, frame: 0,
                startX: e.clientX, startY: e.clientY, clientX: e.clientX, clientY: e.clientY,
                grabX: e.clientX - box.left, grabY: e.clientY - box.top,
                width: box.width, height: box.height,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
              const d = drag.current;
              if (!d || d.pointerId !== e.pointerId) return;
              if (!suppressClick.current && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return;
              suppressClick.current = true;
              d.clientX = e.clientX;
              d.clientY = e.clientY;
              if (!d.frame) d.frame = requestAnimationFrame(followPointer);
            }}
            onLostPointerCapture={e => endDrag(e)}
            onPointerCancel={e => endDrag(e)}
            onPointerUp={e => endDrag(e, a)}
          >
            {inline ? (
              <span className="pointer-events-none line-clamp-5 whitespace-pre-wrap wrap-anywhere">{a.text}</span>
            ) : (
              <svg className="pointer-events-none" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65">
                <path d="M5 16C0 12 3 3 12 3S23 9 21 14Q19 19 10 18L5 21Z" />
                <path d="M8 9h8M8 13h5" />
              </svg>
            )}
          </button>
        );
      })}
      {open && anchor && (
        <CommentCard
          comment={open}
          containerRef={containerRef}
          left={anchor.left + open.offset.x}
          top={anchor.top + open.offset.y}
          onClose={() => setOpen(null)}
          onSave={onChange ? (comment, point) => save(point ? atPoint(comment, point.left, point.top) : comment) : undefined}
          onDelete={existing && onChange ? () => {
            onChange(annotations.filter(a => a.id !== open.id));
            setOpen(null);
          } : undefined}
        />
      )}
    </div>
  );
}

interface CardProps {
  comment: Annotation;
  containerRef: Props['containerRef'];
  left: number;
  top: number;
  onClose: () => void;
  onSave?: (comment: Annotation, point: Rect | null) => void;
  onDelete?: () => void;
}

function CommentCard({ comment, containerRef, left, top, onClose, onSave, onDelete }: CardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [drop, setDrop] = useState<Rect | null>(null);
  const grab = useRef<Rect | null>(null);
  const [showText, setShowText] = useState(comment.showText ?? false);
  const [text, setText] = useState(comment.text ?? '');

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('textarea')?.focus({ preventScroll: true });
    const position = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      el.style.left = Math.max(12, Math.min(rect.left + left - 12, window.innerWidth - el.offsetWidth - 12)) + 'px';
      el.style.top = Math.max(12, Math.min(rect.top + top, window.innerHeight - el.offsetHeight - 12)) + 'px';
    };
    position();
    window.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      el.close();
    };
  }, [containerRef, left, top]);

  function submit() {
    if (text.trim()) onSave?.({ ...comment, text: text.trim(), showText }, drop);
  }

  return (
    <dialog ref={dialog} aria-label="comment" onCancel={onClose}
      onClick={e => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
          if (!onSave || (!drop && text === (comment.text ?? '') && showText === !!comment.showText)) onClose();
        }
      }}
      className="pointer-events-auto fixed inset-auto m-0 max-h-[80dvh] w-72 max-w-[calc(100vw-24px)] overflow-auto rounded-2xl border border-accent/15 bg-white p-4 text-sm text-ink shadow-lg backdrop:bg-black/5">
      <div className="mb-2 flex items-center justify-between">
        <h3
          className={`flex flex-1 items-center gap-2 font-display text-2xl text-accent ${onSave ? 'touch-none cursor-grab select-none active:cursor-grabbing' : ''}`}
          title={onSave ? 'drag to move comment' : undefined}
          onPointerDown={e => {
            if (!onSave || !dialog.current || !e.isPrimary || e.button !== 0) return;
            e.preventDefault();
            const box = dialog.current.getBoundingClientRect();
            grab.current = { left: e.clientX - box.left, top: e.clientY - box.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            const el = dialog.current;
            const sheet = containerRef.current?.getBoundingClientRect();
            if (!el || !sheet || !grab.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const x = e.clientX - grab.current.left;
            const y = e.clientY - grab.current.top;
            el.style.left = Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8)) + 'px';
            el.style.top = Math.max(8, Math.min(y, window.innerHeight - el.offsetHeight - 8)) + 'px';
            setDrop({ left: x + 12 - sheet.left, top: y - sheet.top });
          }}
          onLostPointerCapture={() => { grab.current = null; }}
        >
          {onSave && <svg aria-hidden="true" width="12" height="18" fill="currentColor">
            <path d="M3 3h.1M9 3h.1M3 9h.1M9 9h.1M3 15h.1M9 15h.1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>}
          comment
        </h3>
        <button aria-label={onSave ? 'cancel comment' : 'close comment'} className="size-7 rounded-full text-lg text-ink-soft hover:bg-panel-2" onClick={onClose}>×</button>
      </div>
      {onSave ? (
        <>
          <textarea autoFocus aria-label="comment text" value={text} placeholder="write a comment…"
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              submit();
            }}
            className="block min-h-24 w-full resize-y rounded-xl bg-panel-2 p-3 text-sm leading-relaxed" />
          <p className="mt-1.5 text-xs text-ink-faint">enter to save · shift + enter for a new line</p>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" className="size-4 accent-accent" checked={showText} onChange={e => setShowText(e.target.checked)} />
            keep text visible
          </label>
          <div className="mt-3 flex items-center gap-3 text-xs">
            {onDelete && <button className="text-danger" onClick={onDelete}>delete</button>}
            <button className="ml-auto text-ink-soft" onClick={onClose}>cancel</button>
            <button className="pen-action px-4 py-2 disabled:opacity-40" disabled={!text.trim()} onClick={submit}>save</button>
          </div>
        </>
      ) : <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{text}</p>}
    </dialog>
  );
}
