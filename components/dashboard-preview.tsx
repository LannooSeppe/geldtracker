import { ArrowDownLeft, ArrowUpRight, CalendarDays, PiggyBank } from "lucide-react";

export function DashboardPreview() {
  return (
    <figure className="space-y-4 rounded-3xl border border-white/70 bg-card p-4 text-card-foreground shadow-xl shadow-rose-950/10 dark:border-indigo-400/20 sm:p-6">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <CalendarDays aria-hidden="true" className="h-5 w-5 text-indigo-600 dark:text-indigo-300" />
          Maandoverzicht
        </span>
        <span className="text-xs text-muted-foreground">Voorbeeld</span>
      </figcaption>
      <dl className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="min-w-0 rounded-2xl bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
          <dt className="flex flex-wrap items-center gap-1 text-sm">
            <ArrowDownLeft aria-hidden="true" className="h-4 w-4" /> Inkomsten
          </dt>
          <dd className="mt-1 break-words text-lg font-bold tabular-nums sm:text-xl">€ 1.950</dd>
        </div>
        <div className="min-w-0 rounded-2xl bg-rose-50 p-3 text-rose-950 dark:bg-rose-950 dark:text-rose-100">
          <dt className="flex flex-wrap items-center gap-1 text-sm">
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" /> Uitgaven
          </dt>
          <dd className="mt-1 break-words text-lg font-bold tabular-nums sm:text-xl">€ 1.240</dd>
        </div>
      </dl>
      <div className="space-y-2 rounded-2xl bg-indigo-50 p-3 text-indigo-950 dark:bg-indigo-950 dark:text-indigo-100">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 font-semibold">
            <PiggyBank aria-hidden="true" className="h-4 w-4" /> Spaardoel
          </span>
          <span className="tabular-nums">€ 360 van € 500</span>
        </div>
        <progress aria-label="Voorbeeld spaardoel" value={360} max={500} className="block h-2 w-full overflow-hidden rounded-full bg-indigo-200 [&::-moz-progress-bar]:bg-indigo-600 [&::-webkit-progress-bar]:bg-indigo-200 [&::-webkit-progress-value]:bg-indigo-600 dark:bg-indigo-900 dark:[&::-moz-progress-bar]:bg-indigo-300 dark:[&::-webkit-progress-bar]:bg-indigo-900 dark:[&::-webkit-progress-value]:bg-indigo-300" />
      </div>
    </figure>
  );
}
