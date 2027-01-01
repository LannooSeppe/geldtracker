"use client";

import { useMemo } from "react";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { amountStops, nearestStop } from "./amount-range";

const text = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "").replace(".", ",");

export function AmountSlider({ highest, min, max, invalid, onChange }: {
  highest: number;
  min: string;
  max: string;
  invalid: boolean;
  onChange: (range: { min: string; max: string }) => void;
}) {
  const stops = useMemo(() => amountStops(highest), [highest]);
  const last = stops.length - 1;
  const low = Math.min(nearestStop(stops, parseAmountCents(min, { allowNegative: false }) ?? 0), last);
  const high = Math.max(low, nearestStop(stops, parseAmountCents(max, { allowNegative: false }) || stops[last]));
  const field = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base tabular-nums aria-invalid:border-red-500";

  return (
    <fieldset className="col-span-full min-w-0 text-sm">
      <legend className="font-medium">Bedrag</legend>
      <div className="gt-range" style={{ "--low": (100 * low) / last + "%", "--high": (100 * high) / last + "%" } as React.CSSProperties}>
        <input type="range" min={0} max={last} value={low} aria-label="Laagste bedrag"
          aria-valuetext={"vanaf € " + text(stops[low])} style={{ zIndex: low > last / 2 ? 2 : 1 }}
          onChange={(e) => {
            const next = Math.min(e.currentTarget.valueAsNumber, high);
            onChange({ min: next ? text(stops[next]) : "", max });
          }} />
        <input type="range" min={0} max={last} value={high} aria-label="Hoogste bedrag"
          aria-valuetext={high === last && !max ? "geen maximum" : "tot € " + text(stops[high])} style={{ zIndex: low > last / 2 ? 1 : 2 }}
          onChange={(e) => {
            const next = Math.max(e.currentTarget.valueAsNumber, low);
            onChange({ min, max: next === last ? "" : text(stops[next]) });
          }} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0">Van (€)
          <input inputMode="decimal" autoComplete="off" placeholder="0" value={min} aria-invalid={invalid}
            onChange={(e) => onChange({ min: e.target.value, max })} className={field} />
        </label>
        <label className="min-w-0">Tot (€)
          <input inputMode="decimal" autoComplete="off" placeholder="Geen maximum" value={max} aria-invalid={invalid}
            onChange={(e) => onChange({ min, max: e.target.value })} className={field} />
        </label>
      </div>
      {invalid && <p role="alert" className="mt-1">Vul geldige bedragen in, met het laagste bedrag links.</p>}
    </fieldset>
  );
}
