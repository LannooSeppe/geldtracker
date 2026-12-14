"use client";

import { Menu } from "lucide-react";
import { createPortal } from "react-dom";
import {
  useOptimistic, useRef, useState, useTransition,
  type KeyboardEvent, type PointerEvent, type ReactNode,
} from "react";
import { moveSavedLabel } from "../actions/saved-label";
import { reorderLabels, type LabelMove } from "../label-order";

type LabelRow = { name: string; content: ReactNode };
type Drag = {
  name: string;
  pointerId: number;
  startY: number;
  x: number;
  y: number;
  frame: number | null;
  drop: LabelMove | null;
  height: number;
};

type Preview = {
  name: string;
  move: LabelMove | null;
  height: number;
  settling?: boolean;
};

export function SortableLabelList({ items, className }: { items: LabelRow[]; className?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [rows, moveOptimistically] = useOptimistic<LabelRow[], LabelMove>(items, reorderLabels);

  function saveMove(move: LabelMove) {
    if (pending || reorderLabels(rows, move) === rows) return;
    setMessage("");
    startTransition(async () => {
      moveOptimistically(move);
      try {
        const saved = await moveSavedLabel(move);
        setMessage(saved ? `${move.name} verplaatst.` : "De volgorde kon niet worden opgeslagen.");
      } catch {
        setMessage("De volgorde kon niet worden opgeslagen.");
      } finally {
        setPreview(null);
      }
    });
  }

  function dropAt(drag: Drag): LabelMove | null {
    const list = listRef.current;
    if (!list) return null;
    const bounds = list.getBoundingClientRect();
    if (drag.x < bounds.left - 16 || drag.x > bounds.right + 16 ||
        drag.y < bounds.top - 16 || drag.y > bounds.bottom + 16) return null;

    let last: string | undefined;
    for (const row of list.querySelectorAll<HTMLLIElement>(":scope > [data-label-row]")) {
      const target = row.getAttribute("data-label-row");
      if (!target || target === drag.name) continue;
      last = target;
      // Measure the layout positions so the animated rows cannot move their own drop targets.
      if (drag.y - bounds.top < row.offsetTop + row.offsetHeight / 2) {
        return { name: drag.name, target, placement: "before" };
      }
    }
    return last ? { name: drag.name, target: last, placement: "after" } : null;
  }

  function positionGhost(ghost: HTMLDivElement, drag: Drag) {
    const edge = 8;
    const maxX = window.innerWidth - ghost.offsetWidth - edge;
    const maxY = window.innerHeight - ghost.offsetHeight - edge;
    const above = drag.y - ghost.offsetHeight - 16;
    const x = Math.max(edge, Math.min(drag.x + 12, maxX));
    const y = Math.max(edge, Math.min(above >= edge ? above : drag.y + 16, maxY));
    ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function trackPointer() {
    const drag = dragRef.current;
    if (!drag || !listRef.current) return;
    const drop = dropAt(drag);
    if (drag.frame === null || drop?.target !== drag.drop?.target || drop?.placement !== drag.drop?.placement) {
      drag.drop = drop;
      setPreview({ name: drag.name, move: drop, height: drag.height });
    }
    if (ghostRef.current) positionGhost(ghostRef.current, drag);

    const edge = 56;
    if (drop && drag.y < edge) window.scrollBy(0, -Math.min(16, edge - drag.y));
    if (drop && drag.y > window.innerHeight - edge) {
      window.scrollBy(0, Math.min(16, drag.y - (window.innerHeight - edge)));
    }
    drag.frame = requestAnimationFrame(trackPointer);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, name: string) {
    if (event.button !== 0 || !event.isPrimary || pending || rows.length < 2) return;
    const row = event.currentTarget.closest<HTMLLIElement>("[data-label-row]");
    if (!row) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      name, pointerId: event.pointerId, startY: event.clientY,
      x: event.clientX, y: event.clientY, frame: null, drop: null, height: row.offsetHeight,
    };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.frame === null && Math.abs(drag.y - drag.startY) >= 5) trackPointer();
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.frame === null) return;
    cancelAnimationFrame(drag.frame);
    const move = commit ? dropAt({ ...drag, x: event.clientX, y: event.clientY }) : null;
    if (!move || pending || reorderLabels(rows, move) === rows) {
      setPreview(null);
      return;
    }
    setPreview({ name: drag.name, move, height: drag.height, settling: true });
    saveMove(move);
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: rows.length - 1 };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const target = offsets[event.key as keyof typeof offsets];
    if (!rows[target] || target === index) return;
    saveMove({
      name: rows[index].name,
      target: rows[target].name,
      placement: target < index ? "before" : "after",
    });
  }

  const disabled = pending || rows.length < 2;
  const orderedPreview = preview?.move ? reorderLabels(rows, preview.move) : rows;
  const from = preview ? rows.findIndex(({ name }) => name === preview.name) : -1;
  const to = preview ? orderedPreview.findIndex(({ name }) => name === preview.name) : -1;
  return (
    <>
      <ul ref={listRef} className={`relative ${className ?? ""}`} aria-busy={pending}>
        {rows.map(({ name, content }, index) => {
          let shift = 0;
          if (preview && from >= 0 && to >= 0) {
            if (from < index && index <= to) shift = -preview.height;
            if (to <= index && index < from) shift = preview.height;
          }
          const dragging = preview?.name === name && (!preview.settling || from !== to);
          return (
            <li
              key={name}
              data-label-row={name}
              style={shift ? { transform: `translateY(${shift}px)` } : undefined}
              className={`relative flex min-w-0 items-start gap-1 py-1 ${preview?.settling ? "" : "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"} ${dragging ? "opacity-0" : ""}`}
            >
              {preview?.move?.target === name && !preview.settling && (
                <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded bg-primary ${preview.move.placement === "before" ? "top-0" : "bottom-0"}`} />
              )}
              <button
                type="button"
                aria-label={`Verplaats ${name}`}
                aria-keyshortcuts="ArrowUp ArrowDown Home End"
                aria-disabled={disabled}
                title="Sleep of gebruik de pijltjestoetsen"
                className={`grid size-11 shrink-0 touch-none select-none place-items-center rounded-lg text-muted-foreground ${disabled
                  ? "cursor-default opacity-40"
                  : "cursor-grab hover:bg-accent hover:text-foreground active:cursor-grabbing"}`}
                onPointerDown={(event) => startDrag(event, name)}
                onPointerMove={moveDrag}
                onPointerUp={(event) => finishDrag(event, true)}
                onPointerCancel={(event) => finishDrag(event, false)}
                onLostPointerCapture={(event) => finishDrag(event, false)}
                onKeyDown={(event) => moveWithKeys(event, index)}
              >
                <Menu aria-hidden="true" size={18} />
              </button>
              {content}
            </li>
          );
        })}
      </ul>
      {preview && !preview.settling && createPortal(
        <div
          aria-hidden="true"
          ref={(ghost) => {
            ghostRef.current = ghost;
            if (ghost && dragRef.current) positionGhost(ghost, dragRef.current);
          }}
          className="pointer-events-none fixed left-0 top-0 z-[100] flex max-w-[calc(100vw-1rem)] select-none items-center gap-2 rounded-xl border border-primary/40 bg-card px-3 py-2 text-sm font-medium text-card-foreground shadow-lg"
        >
          <Menu aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">{preview.name}</span>
        </div>,
        document.body,
      )}
      <p role="status" className={message.startsWith("De volgorde") ? "text-sm text-destructive" : "sr-only"}>{message}</p>
    </>
  );
}
