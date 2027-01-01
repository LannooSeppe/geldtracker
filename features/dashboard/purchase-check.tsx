"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { money, perDay } from "@/features/insights/maths";
import { parseAmountCents } from "@/lib/parse-amount-cents";

export function PurchaseCheck({ available, days, pace }: { available: number; days: number; pace: number }) {
  const [purchase, setPurchase] = useState("");
  const amount = parseAmountCents(purchase || "0", { allowNegative: false });
  const left = available - (amount ?? 0);
  return (
    <details className="group mt-2 border-t border-foreground/10">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
        Wat als ik iets koop?
        <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-2 text-sm">
        <label className="block">
          Bedrag van je aankoop (€)
          <input inputMode="decimal" value={purchase} onChange={(e) => setPurchase(e.target.value)} placeholder="Bijv. 50"
            className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-base" />
        </label>
        <div aria-live="polite" className="space-y-1">
          {amount === null ? <p>Vul een positief bedrag in met maximaal twee decimalen.</p> : ([
              [left < 0 ? "Tekort" : "Nog vrij", Math.abs(left)],
              ["Per dag", perDay(left, days)],
              ["Geschat over op het einde van de maand", left - pace * (days - 1)],
            ] as const).map(([label, value]) => (
            <p key={label} className="flex flex-wrap justify-between gap-2">{label} <strong className="tabular-nums">{money(value)}</strong></p>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Er wordt niets geboekt. De schatting rekent met {money(pace)} per dag, je gemiddelde van de laatste 28 dagen zonder vaste kosten.
        </p>
      </div>
    </details>
  );
}
