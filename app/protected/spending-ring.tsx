"use client";

import { ChartPie } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 1 });

type Segment = { label: string; color: string; amount: number; links: { text: string; href: string }[] };

export function SpendingRing({ label, segments, unavailable }: {
  label: string;
  segments: Segment[];
  unavailable: boolean;
}) {
  const sweepMaskId = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const total = segments.reduce((sum, segment) => sum + segment.amount, 0);
  const active = hovered ?? focused ?? selected;
  const activeSegment = active === null ? undefined : segments[active];
  let start = 0;

  function toggle(index: number) {
    setSelected((value) => value === index ? null : index);
  }

  return (
    <figure className="min-w-0 space-y-2 text-center">
      <div className="relative mx-auto aspect-square w-full max-w-44">
        <svg
          viewBox="0 0 120 120"
          className="block h-full w-full"
          role="group"
          aria-label={`Uitgaven per label in ${label}`}
          onPointerLeave={() => setHovered(null)}
        >
          <circle cx="60" cy="60" r="46" strokeWidth="17" fill="none" className="stroke-rose-100 dark:stroke-rose-950" />
          {total > 0 && (
            <defs>
              <mask id={sweepMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
                <circle cx="60" cy="60" r="46" pathLength="1" stroke="white" strokeWidth="28"
                  strokeDasharray="1 1" fill="none" className="spending-ring-sweep" />
              </mask>
            </defs>
          )}
          <g transform="rotate(-90 60 60)" mask={total > 0 ? `url(#${sweepMaskId})` : undefined}>
            {segments.map((segment, index) => {
              const share = segment.amount / total;
              const offset = start;
              start += share;
              return (
                <circle
                  key={index}
                  cx="60"
                  cy="60"
                  r="46"
                  pathLength="1"
                  stroke={segment.color}
                  strokeWidth={active === index ? 23 : 17}
                  strokeDasharray={share === 1 ? undefined : `${share} ${1 - share}`}
                  strokeDashoffset={-offset}
                  fill="none"
                  pointerEvents="visiblePainted"
                  opacity={active === null || active === index ? 1 : 0.65}
                  className="cursor-pointer outline-none motion-safe:transition-[stroke-width,opacity] motion-safe:duration-200"
                  role="button"
                  tabIndex={0}
                  aria-label={`${segment.label}, ${percent.format(share)}`}
                  aria-pressed={selected === index}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setHovered(index);
                  }}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible")) setFocused(index);
                  }}
                  onBlur={() => setFocused(null)}
                  onClick={() => toggle(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setFocused(null);
                      setSelected(null);
                      setHovered(null);
                    }
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setFocused(index);
                      toggle(index);
                    }
                  }}
                />
              );
            })}
          </g>
        </svg>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center text-xl font-bold tabular-nums">
          {activeSegment ? percent.format(activeSegment.amount / total) : <ChartPie className="h-6 w-6 text-muted-foreground" />}
        </span>
      </div>
      <figcaption className="text-sm font-medium">{label}</figcaption>
      <p className="min-h-4 break-words text-xs text-muted-foreground">
        {activeSegment?.label ?? (!total && !unavailable ? "Geen uitgaven" : null)}
      </p>
      {selected !== null && segments[selected]?.links.map(({ href, text }) => (
        <Link key={href} href={href} prefetch={false} className="block break-words rounded-lg border px-2 py-2 text-sm font-medium underline hover:bg-accent">
          {text}
        </Link>
      ))}
    </figure>
  );
}
