import Link from "next/link";
import { CalendarClock, CheckCircle2, Repeat } from "lucide-react";
import type { getMonthData } from "@/features/dashboard/dashboard-data";

const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const dateLabel = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });

type Props = Pick<Awaited<ReturnType<typeof getMonthData>>, "fixed" | "planned" | "month" | "currentMonth" | "hasError">;

export function FixedCosts({ fixed, planned, month, currentMonth, hasError }: Props) {
  const booked = new Set(fixed.map((row) => row.id));
  const pending = planned?.filter((row) => !booked.has(row.id)) ?? [];
  const rows = [...fixed, ...pending].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section className="min-w-0 space-y-3 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
          <Repeat size={19} className="text-primary" aria-hidden /> Vaste kosten
        </h2>
        <Link href="/protected/recurring-expenses" prefetch={false} aria-label="Vaste kosten beheren"
          className="inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-medium hover:bg-accent">Beheren</Link>
      </div>
      {hasError ? <p role="alert">Vaste kosten konden niet worden geladen.</p> : (
        <>
          <dl className="flex flex-wrap gap-3 text-sm tabular-nums">
            <div className="min-w-0 flex-1 rounded-xl bg-muted p-3">
              <dt className="text-xs text-muted-foreground">Geboekt</dt>
              <dd className="mt-1 break-words font-semibold">{euro.format(fixed.reduce((sum, row) => sum + row.amount_cents, 0) / 100)}</dd>
            </div>
            {month === currentMonth && (
              <div className="min-w-0 flex-1 rounded-xl bg-muted p-3">
                <dt className="text-xs text-muted-foreground">Nog te boeken</dt>
                <dd className="mt-1 break-words font-semibold">{planned ? euro.format(pending.reduce((sum, row) => sum + row.amount_cents, 0) / 100) : "Onbekend"}</dd>
              </div>
            )}
          </dl>
          {rows.length ? (
            <ul className="divide-y text-sm">
              {rows.map((row) => {
                const done = booked.has(row.id);
                const Icon = done ? CheckCircle2 : CalendarClock;
                return (
                  <li key={row.id + row.date} className="flex items-center gap-3 py-2.5">
                    <Icon size={18} aria-hidden className={"shrink-0 " + (done ? "text-emerald-600 dark:text-emerald-400" : "text-primary")} />
                    <div className="min-w-0 flex-1 break-words">
                      <p className="font-medium">{row.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {done ? "Geboekt" : "Gepland"} · <time dateTime={row.date}>{dateLabel.format(new Date(row.date))}</time>
                      </p>
                    </div>
                    <span className="max-w-[45%] break-words font-medium tabular-nums">{euro.format(row.amount_cents / 100)}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Geen vaste kosten geboekt in deze maand.</p>}
        </>
      )}
    </section>
  );
}
