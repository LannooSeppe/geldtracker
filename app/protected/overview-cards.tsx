import Link from "next/link";
import { ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, CalendarDays, ChevronRight, List, ReceiptText } from "lucide-react";
import type { getDashboardData } from "./dashboard-data";
import { monthDate } from "./monthly-calendar";
import { labelIcons } from "./label-style";

type Dashboard = Awaited<ReturnType<typeof getDashboardData>>;
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const monthLabel = new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("nl-BE", { dateStyle: "medium", timeZone: "UTC" });

export function MonthBalance({ month, income, expenses, hasError }: Pick<Dashboard, "income" | "expenses" | "month"> & { hasError: boolean }) {
  return (
    <Link href="/protected/month" prefetch={false}
      className="block min-w-0 space-y-3 rounded-3xl border bg-card p-4 shadow-sm transition-colors hover:border-primary sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <CalendarDays size={19} aria-hidden className="text-primary" /> Maandsaldo
        </h2>
        <span className="flex items-center gap-1 text-right text-xs font-medium text-primary">
          {monthLabel.format(monthDate(month))} <ChevronRight className="shrink-0" size={16} aria-hidden />
        </span>
      </div>
      {hasError ? <p role="alert">Het maandsaldo kon niet worden geladen.</p> : (
        <>
          <p className="break-words text-2xl font-bold tabular-nums tracking-tight">
            {income < expenses && "−"}{euro.format(Math.abs(income - expenses) / 100)}
          </p>
          <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-sm tabular-nums">
            <div className="min-w-0">
              <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowDownLeft size={15} aria-hidden className="text-emerald-600 dark:text-emerald-400" /> Inkomsten
              </dt>
              <dd className="mt-1 break-words font-semibold">{euro.format(income / 100)}</dd>
            </div>
            <div className="min-w-0 border-l pl-3">
              <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowUpRight size={15} aria-hidden className="text-rose-600 dark:text-rose-400" /> Uitgaven
              </dt>
              <dd className="mt-1 break-words font-semibold">{euro.format(expenses / 100)}</dd>
            </div>
          </dl>
        </>
      )}
    </Link>
  );
}

export function RecentPreview({ recentTransactions, savedLabels, historyError }:
  Pick<Dashboard, "recentTransactions" | "savedLabels" | "historyError">) {
  const labels = new Map(savedLabels?.map((label) => [label.name, label]));
  return (
    <section id="recente-transacties" className="min-w-0 space-y-3 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
        <List size={20} aria-hidden className="text-primary" /> Recente transacties
      </h2>
      {historyError ? <p role="alert">Je transacties konden niet worden geladen.</p> : !recentTransactions?.length
        ? <p className="text-sm text-muted-foreground">Je hebt nog geen transacties geboekt.</p>
        : (
          <ul className="divide-y">
            {recentTransactions.map((row) => {
              const transfer = Boolean(row.transfer_id);
              const expense = row.type === "expense";
              const label = labels.get(row.category);
              const Icon = transfer ? ArrowLeftRight : row.hasReceiptPhoto ? ReceiptText : expense ? ArrowUpRight : ArrowDownLeft;
              const tone = transfer ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                : expense ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";
              return (
                <li key={row.id}>
                  <Link prefetch={false} href={transfer ? "/protected/transactions?type=transfer"
                    : "/protected/transactions/" + encodeURIComponent(row.id) + "/edit"}
                    className={"grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 rounded-xl px-1.5 py-3 text-sm sm:gap-x-3 " +
                      (transfer ? "bg-indigo-50 text-indigo-900 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-900/70" : "hover:bg-muted")}>
                    <span className={"row-span-2 grid size-8 place-items-center rounded-xl " + tone}>
                      {label && !transfer ? <span aria-hidden>{labelIcons[label.icon].glyph}</span> : <Icon size={16} aria-hidden />}
                    </span>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-2 font-semibold">
                      <span className="min-w-0 break-words">{row.description}</span>
                      <span className={"ml-auto break-all tabular-nums " + (!transfer && !expense ? "text-emerald-700 dark:text-emerald-300" : "")}>
                        {transfer ? "" : expense ? "−" : "+"}{euro.format(row.amount_cents / 100)}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-2 text-xs">
                      <span className={"min-w-0 break-words " + (transfer ? "" : "text-muted-foreground")}>
                        {row.accountLine}{!transfer && row.category ? " · " + row.category : ""}
                      </span>
                      <time className="text-muted-foreground" dateTime={row.transaction_date}>{dateLabel.format(new Date(row.transaction_date))}</time>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      <Link href="/protected/transactions" prefetch={false} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-primary hover:underline">
        Alles bekijken <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
