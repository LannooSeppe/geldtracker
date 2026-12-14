"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import type { RepaymentDirection } from "./repayments";

const views = [
  { direction: "to_receive", label: "Te ontvangen" },
  { direction: "to_pay", label: "Terug te geven" },
] as const;

const fadeOutMs = 140;

export function RepaymentViews({ initialDirection, incoming, outgoing }: {
  initialDirection: RepaymentDirection;
  incoming: ReactNode;
  outgoing: ReactNode;
}) {
  const panelId = useId();
  const [selected, setSelected] = useState(initialDirection);
  const [shown, setShown] = useState(initialDirection);
  const switching = selected !== shown;

  useEffect(() => {
    if (!switching) return;
    const timer = window.setTimeout(() => setShown(selected), fadeOutMs);
    return () => window.clearTimeout(timer);
  }, [selected, switching]);

  function choose(direction: RepaymentDirection) {
    setSelected(direction);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setShown(direction);
  }

  return (
    <>
      <div role="group" aria-label="Geld ontvangen of teruggeven" className="relative grid grid-cols-2 rounded-xl bg-muted p-1">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border bg-card shadow-sm motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out ${selected === "to_pay" ? "translate-x-full" : ""}`}
        />
        {views.map(({ direction, label }) => (
          <button key={direction} type="button" aria-pressed={selected === direction} aria-controls={panelId}
            className={`relative min-h-11 rounded-lg px-1.5 py-2 text-sm font-medium ${selected === direction ? "text-foreground" : "text-muted-foreground"}`}
            onClick={() => choose(direction)}>
            {label}
          </button>
        ))}
      </div>
      <div id={panelId} inert={switching} aria-busy={switching}>
        <div className={switching ? "motion-safe:animate-[repayment-fade-out_140ms_ease-in_both]" : "motion-safe:animate-[repayment-fade-in_200ms_ease-out_both]"}>
          <div hidden={shown !== "to_receive"}>{incoming}</div>
          <div hidden={shown !== "to_pay"}>{outgoing}</div>
        </div>
      </div>
    </>
  );
}
