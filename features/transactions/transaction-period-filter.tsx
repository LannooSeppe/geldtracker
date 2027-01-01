"use client";

import { useState } from "react";
import { lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import { CalendarField } from "@/components/calendar-field";

type Period = "all" | "current" | "previous" | "custom";

export function TransactionPeriodFilter({ currentMonth, from = "", to = "", fieldClass }: {
  currentMonth: string;
  from?: string;
  to?: string;
  fieldClass: string;
}) {
  const previousMonth = shiftMonth(currentMonth, -1);
  const presetDates = {
    all: { from: "", to: "" },
    current: { from: currentMonth + "-01", to: lastDayOfMonth(currentMonth) },
    previous: { from: previousMonth + "-01", to: lastDayOfMonth(previousMonth) },
  };
  const initiallySelected: Period = !from && !to ? "all"
    : from === presetDates.current.from && to === presetDates.current.to ? "current"
    : from === presetDates.previous.from && to === presetDates.previous.to ? "previous"
    : "custom";
  const [period, setPeriod] = useState(initiallySelected);
  const [custom, setCustom] = useState({ from, to });

  return (
    <fieldset className="col-span-full min-w-0">
      <legend className="text-sm font-medium">Periode</legend>
      <select aria-label="Periode" value={period} onChange={(event) => setPeriod(event.target.value as Period)} className={fieldClass}>
        <option value="all">Alle periodes</option>
        <option value="current">Deze maand</option>
        <option value="previous">Vorige maand</option>
        <option value="custom">Aangepaste periode</option>
      </select>
      {period === "custom" ? (
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3">
          <label className="min-w-0 text-sm">
            Vanaf
            <CalendarField type="date" name="from" value={custom.from}
              onValueChange={(from) => setCustom((range) => ({ ...range, from }))} />
          </label>
          <label className="min-w-0 text-sm">
            Tot en met
            <CalendarField type="date" name="to" value={custom.to}
              onValueChange={(to) => setCustom((range) => ({ ...range, to }))} />
          </label>
        </div>
      ) : (
        <>
          <input type="hidden" name="from" value={presetDates[period].from} />
          <input type="hidden" name="to" value={presetDates[period].to} />
        </>
      )}
    </fieldset>
  );
}
