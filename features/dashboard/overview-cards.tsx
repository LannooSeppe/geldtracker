import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ReceiptText,
} from "lucide-react";
import type { getDashboardData } from "./dashboard-data";
import { monthDate } from "@/lib/monthly-calendar";
import { labelIcons } from "@/features/labels/label-style";

type Dashboard = Awaited<ReturnType<typeof getDashboardData>>;
const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});
const monthLabel = new Intl.DateTimeFormat("nl-BE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dateLabel = new Intl.DateTimeFormat("nl-BE", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function MonthBalance({
  month,
  income,
  expenses,
  hasError,
}: Pick<Dashboard, "income" | "expenses" | "month"> & { hasError: boolean }) {
  return (
    <Link
      href="/protected/month"
      prefetch={false}
      className="gt-month group block min-w-0 space-y-3"
    >
      <div className="hidden items-center justify-between gap-2 font-semibold sm:flex">
        <h2 className="text-sm first-letter:uppercase">
          {monthLabel.format(monthDate(month))}
        </h2>
        <ChevronRight className="text-primary" size={17} aria-hidden />
      </div>
      {hasError ? (
        <p role="alert">Maandoverzicht tijdelijk niet beschikbaar.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums">
            {(
              [
                ["Inkomsten", income, ArrowDownLeft],
                ["Uitgaven", expenses, ArrowUpRight],
              ] as const
            ).map(([name, value, Icon], index) => (
              <div key={name} className="min-w-0">
                <dt className="flex items-center gap-1 text-xs text-muted-foreground sm:text-sm">
                  <Icon
                    size={16}
                    aria-hidden
                    className={
                      index
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }
                  />
                  {name}
                </dt>
                <dd className="mt-1 break-words text-base font-semibold tracking-tight sm:text-xl">
                  {euro.format(value / 100)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap justify-between gap-1 border-t border-foreground/10 pt-2 text-sm">
            <span className="flex items-center gap-1 text-muted-foreground">
              Maandsaldo{" "}
              <ChevronRight className="sm:hidden" size={14} aria-hidden />
            </span>
            <strong>{euro.format((income - expenses) / 100)}</strong>
          </div>
        </>
      )}
    </Link>
  );
}

export function RecentPreview({
  recentTransactions,
  savedLabels,
  historyError,
}: Pick<Dashboard, "recentTransactions" | "savedLabels" | "historyError">) {
  const labels = new Map(savedLabels?.map((label) => [label.name, label]));
  return (
    <section
      id="recente-transacties"
      className="min-w-0 lg:col-start-1 lg:row-start-1"
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">
          Recente transacties
        </h2>
        <Link
          href="/protected/transactions"
          aria-label="Alle transacties bekijken"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <span className="sm:hidden">Alle</span>
          <span className="hidden sm:inline">Alle bekijken</span>{" "}
          <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
      {historyError ? (
        <p role="alert">Je transacties konden niet worden geladen.</p>
      ) : !recentTransactions?.length ? (
        <p className="text-sm text-muted-foreground">
          Je hebt nog geen transacties geboekt.
        </p>
      ) : (
        <ul className="divide-y border-t">
          {recentTransactions.map((row) => {
            const transfer = Boolean(row.transfer_id);
            const expense = row.type === "expense";
            const label = labels.get(row.category);
            const Icon = transfer
              ? ArrowLeftRight
              : row.hasReceiptPhoto
                ? ReceiptText
                : expense
                  ? ArrowUpRight
                  : ArrowDownLeft;
            const tone = transfer
              ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
              : expense
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";
            return (
              <li key={row.id}>
                <Link
                  prefetch={false}
                  href={
                    transfer
                      ? "/protected/transactions?type=transfer"
                      : "/protected/transactions/" +
                        encodeURIComponent(row.id) +
                        "/edit"
                  }
                  className={
                    "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 rounded-xl px-1 py-3.5 text-sm sm:gap-x-3 " +
                    (transfer
                      ? "bg-indigo-50 text-indigo-900 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-900/70"
                      : "hover:bg-muted")
                  }
                >
                  <span
                    className={
                      "row-span-2 grid size-8 place-items-center rounded-xl " +
                      tone
                    }
                  >
                    {label && !transfer ? (
                      <span aria-hidden>{labelIcons[label.icon].glyph}</span>
                    ) : (
                      <Icon size={16} aria-hidden />
                    )}
                  </span>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-2 font-semibold">
                    <span className="min-w-0 break-words">
                      {row.description}
                    </span>
                    <span
                      className={
                        "ml-auto break-all tabular-nums " +
                        (!transfer && !expense
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "")
                      }
                    >
                      {transfer ? "" : expense ? "−" : "+"}
                      {euro.format(row.amount_cents / 100)}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-2 text-xs">
                    <span
                      className={
                        "min-w-0 break-words " +
                        (transfer ? "" : "text-muted-foreground")
                      }
                    >
                      {row.accountLine}
                      {!transfer && row.category ? " · " + row.category : ""}
                    </span>
                    <time
                      className="text-muted-foreground"
                      dateTime={row.transaction_date}
                    >
                      {dateLabel.format(new Date(row.transaction_date))}
                    </time>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
