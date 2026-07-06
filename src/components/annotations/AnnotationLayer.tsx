import { useLayoutEffect, useState, type RefObject } from 'react';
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

const DEFAULT_COLOR = '#e8d95a';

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
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Right after a song loads (or annotations/blocks reset), there's a
  // render where props already reflect the new data but containerRef
  // hasn't attached to its DOM node yet from this effect's vantage point.
  // Rather than depend on exact effect-ordering guarantees, retry across
  // a few animation frames until every annotation's anchor is found.
  useLayoutEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    let attempts = 0;

    function tryMeasure() {
      if (cancelled) return;
      const container = containerRef.current;
      if (!container) {
        if (attempts < 20) {
          attempts += 1;
          requestAnimationFrame(tryMeasure);
        }
        return;
      }
      const rects = measureBlockRects(container);
      setBlockRects(rects);
      if (!ro) {
        ro = new ResizeObserver(() => tryMeasure());
        ro.observe(container);
      }
      const missingAnchor = annotations.some((a) => !(a.anchorBlockId in rects));
      if (missingAnchor && attempts < 20) {
        attempts += 1;
        requestAnimationFrame(tryMeasure);
      }
    }

    tryMeasure();
    window.addEventListener('resize', tryMeasure);
    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener('resize', tryMeasure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutVersion, annotations.length]);

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handlePlaceClick(e: React.MouseEvent) {
    if (!onChange || !active) return;
    const rects = measureBlockRects(containerRef.current);
    const containerRect = containerRef.current!.getBoundingClientRect();
    const point = { x: e.clientX - containerRect.left, y: e.clientY - containerRect.top };
    const anchorId = findAnchorBlockId(rects, point.y);
    if (!anchorId) return;
    const anchorRect = rects[anchorId];
    const comment: Annotation = {
      id: uuidv4(),
      kind: 'note',
      anchorBlockId: anchorId,
      offset: { x: point.x - anchorRect.left, y: point.y - anchorRect.top },
      text: '',
      color: DEFAULT_COLOR,
    };
    setBlockRects(rects);
    onChange([...annotations, comment]);
    setExpandedIds((prev) => new Set(prev).add(comment.id));
    onPlaced?.();
  }

  function updateAnnotation(id: string, patch: Partial<Annotation>) {
    onChange?.(annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  function removeAnnotation(id: string) {
    onChange?.(annotations.filter((a) => a.id !== id));
  }

  // Shared drag implementation. `onTap` fires only if the pointer never
  // moved — used to expand/collapse. Repositioning (handleMove) requires
  // onChange (Edit mode only), but tap detection still runs read-only so
  // Play mode can expand/collapse a comment to read it even though it
  // can't drag or edit one. The *edit-mode* expanded box deliberately
  // has no onTap (relies on its explicit collapse/remove buttons instead)
  // — racing a tap-toggle against those buttons' own click handlers would
  // re-render and unmount the button before its click event fires,
  // silently swallowing the click.
  function handleDragPointerDown(annotation: Annotation, e: React.PointerEvent, onTap?: () => void) {
    e.stopPropagation();
    e.preventDefault();
    let moved = false;

    function handleMove(ev: PointerEvent) {
      moved = true;
      if (!onChange) return;
      const container = containerRef.current;
      const anchor = blockRects[annotation.anchorBlockId];
      if (!container || !anchor) return;
      const containerRect = container.getBoundingClientRect();
      updateAnnotation(annotation.id, {
        offset: { x: ev.clientX - containerRect.left - anchor.left, y: ev.clientY - containerRect.top - anchor.top },
      });
    }
    function handleUp() {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (!moved) onTap?.();
    }
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }

  if (!visible) return null;

  return (
    <div
      onClick={handlePlaceClick}
      className={`absolute inset-0 z-10 ${active ? 'bg-accent/5' : ''}`}
      style={{ pointerEvents: active && onChange ? 'auto' : 'none', cursor: active ? 'copy' : 'default' }}
    >
      {annotations.map((a) => {
        const rect = blockRects[a.anchorBlockId];
        if (!rect) return null;
        const expanded = expandedIds.has(a.id);
        const position: React.CSSProperties = {
          position: 'absolute',
          left: rect.left + a.offset.x,
          top: rect.top + a.offset.y,
        };

        if (!expanded) {
          return (
            <div
              key={a.id}
              onPointerDown={(e) => handleDragPointerDown(a, e, () => toggleExpanded(a.id))}
              style={{ ...position, pointerEvents: 'auto', cursor: onChange ? 'grab' : 'pointer' }}
              title={a.text || 'comment'}
            >
              <ChatIcon />
            </div>
          );
        }

        return (
          <div
            key={a.id}
            onPointerDown={(e) => handleDragPointerDown(a, e, onChange ? undefined : () => toggleExpanded(a.id))}
            style={{ ...position, pointerEvents: 'auto', cursor: onChange ? 'grab' : 'pointer' }}
            className="w-40 rounded-2xl border-2 border-white bg-black p-3 text-xs text-white shadow-lg"
          >
            {onChange ? (
              <>
                <textarea
                  autoFocus
                  value={a.text ?? ''}
                  onChange={(e) => updateAnnotation(a.id, { text: e.target.value })}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="comment…"
                  className="no-focus-ring mb-1 h-14 w-full resize-none bg-transparent text-xs text-white outline-none placeholder-white/40"
                />
                <div className="flex items-center justify-between">
                  <button onClick={(e) => { e.stopPropagation(); toggleExpanded(a.id); }} className="text-[11px] text-white/50 hover:text-white">
                    collapse
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); removeAnnotation(a.id); }} className="text-[11px] text-white/50 hover:text-white">
                    remove
                  </button>
                </div>
              </>
            ) : (
              <p className="whitespace-pre-wrap">{a.text}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChatIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="white"
      strokeWidth="2"
      strokeLinejoin="round"
      style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.7))' }}
    >
      <path d="M12 3C6.48 3 2 6.69 2 11.2c0 2.55 1.44 4.83 3.7 6.32-.12.94-.5 2.4-1.55 3.98a.5.5 0 0 0 .58.75c2.1-.63 3.7-1.62 4.66-2.32.83.2 1.7.31 2.61.31 5.52 0 10-3.69 10-8.24S17.52 3 12 3z" />
    </svg>
  );
}
