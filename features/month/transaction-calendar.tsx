"use client";

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ReceiptText, X } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import type { CalendarDay } from "./calendar-data";
import { lastDayOfMonth, monthDate } from "@/lib/monthly-calendar";

const weekdays = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const fullDate = new Intl.DateTimeFormat("nl-BE", { dateStyle: "full", timeZone: "UTC" });
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const money = (cents: number) => euro.format(cents / 100);

export function TransactionCalendar({ month, today, days }: {
  month: string;
  today: string;
  days: Record<string, CalendarDay>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const offset = (monthDate(month).getUTCDay() + 6) % 7;
  const length = Number(lastDayOfMonth(month).slice(-2));

  return (
    <div role="group" aria-label="Transactiekalender" className="space-y-3">
      <div className="grid grid-cols-7 gap-x-0.5 gap-y-1 text-center text-sm tabular-nums">
        {weekdays.map((day) => (
          <span key={day} aria-hidden className="pb-1 text-xs font-medium uppercase text-muted-foreground">{day}</span>
        ))}
        {Array.from({ length }, (_, index) => {
          const date = month + "-" + String(index + 1).padStart(2, "0");
          const day = days[date];
          const count = day?.entries.length ?? 0;
          const isToday = today === date;
          const title = fullDate.format(new Date(date)) + (day
            ? " · " + count + (count === 1 ? " transactie" : " transacties") + " · " + money(day.expenses) + " uitgegeven"
            : " · Geen transacties");

          return (
            <button type="button" key={date} style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-current={isToday ? "date" : undefined} aria-haspopup="dialog" aria-label={title} title={title}
              onClick={() => setSelected(date)}
              className={"flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring " +
                (isToday ? "bg-primary font-bold text-primary-foreground" : day
                  ? "bg-muted/70 font-semibold hover:bg-accent" : "text-muted-foreground hover:bg-accent")}>
              <time dateTime={date}>{index + 1}</time>
              <span aria-hidden className="isolate flex h-3 items-center justify-center -space-x-1">
                {day?.markers.map(({ name, color }, rank) => (
                  <span key={name} title={name} style={{ backgroundColor: color, zIndex: 3 - rank }}
                    className={"rounded-full border border-black/10 ring-1 ring-card " + (rank === 0 ? "size-3" : "size-2.5")} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {Object.keys(days).length ? "Tik op een dag voor details. Het meest gebruikte label staat vooraan." : "Geen transacties deze maand."}
      </p>
      {selected && <DayDetails date={selected} day={days[selected]} close={() => setSelected(null)} />}
    </div>
  );
}

function DayDetails({ date, day, close }: { date: string; day?: CalendarDay; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // A cached page can be hidden while its native dialog still blocks input.
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="day-heading"
      onClose={(event) => {
        if (!event.currentTarget.open && event.currentTarget.parentElement?.getClientRects().length) close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="m-auto max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-md overscroll-contain rounded-3xl border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/60">
      <div className="sticky top-0 z-10 space-y-3 border-b bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 id="day-heading" className="text-lg font-bold first-letter:uppercase">
            <time dateTime={date}>{fullDate.format(new Date(date))}</time>
          </h3>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Sluiten"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-muted hover:bg-accent">
            <X size={18} aria-hidden />
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-rose-50 p-3 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
            <dt className="flex items-center gap-1"><ArrowUpRight size={15} aria-hidden /> Uitgaven</dt>
            <dd className="mt-1 break-words text-base font-bold tabular-nums">{money(day?.expenses ?? 0)}</dd>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
            <dt className="flex items-center gap-1"><ArrowDownLeft size={15} aria-hidden /> Inkomsten</dt>
            <dd className="mt-1 break-words text-base font-bold tabular-nums">{money(day?.income ?? 0)}</dd>
          </div>
        </dl>
      </div>
      {!day ? <p className="p-5 text-sm text-muted-foreground">Geen transacties op deze dag.</p> : (
        <ul className="divide-y text-sm">
          {day.entries.map((entry) => {
            const transfer = entry.type === "transfer";
            const income = entry.type === "income";
            return (
              <li key={entry.id} className={"space-y-1.5 px-4 py-3 " + (transfer ? "bg-indigo-50 dark:bg-indigo-950/60" : "")}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 font-semibold">
                  <span className="min-w-0 break-words">
                    {transfer && <ArrowLeftRight aria-hidden size={16} className="mr-1 inline text-indigo-600 dark:text-indigo-300" />}
                    {entry.description}
                  </span>
                  <span className={"ml-auto break-all tabular-nums " + (income ? "text-emerald-700 dark:text-emerald-300" : "")}>
                    {transfer ? "" : income ? "+" : "−"}{money(entry.amount)}
                  </span>
                </div>
                <p className="break-words text-muted-foreground">{entry.account}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {entry.labels.map(({ name, color }) => (
                    <span key={name} className="inline-flex min-w-0 items-center gap-1.5">
                      <span aria-hidden style={{ backgroundColor: color }} className="size-2.5 shrink-0 rounded-full border border-foreground/15" />
                      <span className="min-w-0 break-words">{name}</span>
                    </span>
                  ))}
                  {entry.hasReceipt && !transfer && (
                    <Link href={"/protected/transactions/" + encodeURIComponent(entry.id) + "/receipt"} prefetch={false}
                      className="inline-flex min-h-9 items-center gap-1 font-semibold text-primary hover:underline">
                      <ReceiptText aria-hidden size={15} /> Bekijk bon
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </dialog>
  );
}
