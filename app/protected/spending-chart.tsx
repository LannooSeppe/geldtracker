import { ChartPie } from "lucide-react";
import type { ExpenseCategoryTotals } from "./expense-breakdown";
import { monthDate } from "./monthly-calendar";
import type { PreviousMonth } from "./month-comparison";

const colors = ["#e34f65", "#438acb", "#22a68a", "#d89b2f", "#9369db", "#d4783f", "#78879a"];
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const monthLabel = new Intl.DateTimeFormat("nl-BE", { month: "short", year: "numeric", timeZone: "UTC" });
const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 1 });

type Slice = { label: string; color: string; current: number; comparison: number };

function Ring({ label, amounts, colors, unavailable }: { label: string; amounts: number[]; colors: string[]; unavailable: boolean }) {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  let stop = 0;
  const segments = amounts.flatMap((amount, index) => {
    if (!amount) return [];
    const start = stop;
    stop += amount;
    return [colors[index] + " " + (start / total * 100) + "% " + (stop / total * 100) + "%"];
  });

  return (
    <div className="min-w-0 space-y-2 text-center">
      <div
        aria-hidden="true"
        className="mx-auto grid aspect-square w-full max-w-44 place-items-center rounded-full bg-rose-100 dark:bg-rose-950"
        style={total ? { backgroundImage: "conic-gradient(" + segments.join(", ") + ")" } : undefined}
      >
        <span className="grid h-[69%] w-[69%] place-items-center rounded-full bg-card">
          <ChartPie className="h-6 w-6 text-muted-foreground" />
        </span>
      </div>
      <p className="text-sm font-medium">{label}</p>
      {!total && !unavailable && <p className="text-xs text-muted-foreground">Geen uitgaven</p>}
    </div>
  );
}

export function SpendingChart({ month, categories, comparison, unavailable = false }: {
  month: string;
  categories: Map<string | null, ExpenseCategoryTotals>;
  comparison: PreviousMonth | null;
  unavailable?: boolean;
}) {
  const labels = new Set([...categories.keys(), ...(comparison?.categoryExpenses.keys() ?? [])]);
  const amounts = Array.from(labels, (category) => {
    const total = categories.get(category);
    return {
      label: category ?? "Zonder categorie",
      current: (total?.bookedCents ?? 0) + (total?.receiptCents ?? 0),
      comparison: comparison?.categoryExpenses.get(category) ?? 0,
    };
  });

  const positive = amounts.map(({ label, current, comparison }) => ({
    label, current: Math.max(0, current), comparison: Math.max(0, comparison),
  })).filter(({ current, comparison }) => current || comparison)
    .sort((a, b) => Math.max(b.current, b.comparison) - Math.max(a.current, a.comparison) || a.label.localeCompare(b.label, "nl-BE"));
  const slices: Slice[] = positive.slice(0, 6).map((part, index) => ({ ...part, color: colors[index] }));
  if (positive.length > 6) {
    slices.push(positive.slice(6).reduce<Slice>((sum, slice) => ({
      ...sum, current: sum.current + slice.current, comparison: sum.comparison + slice.comparison,
    }), { label: "Overige labels", color: colors[6], current: 0, comparison: 0 }));
  }

  const currentLabel = monthLabel.format(monthDate(month));
  const comparisonLabel = comparison ? monthLabel.format(monthDate(comparison.month)) : "";
  const currentTotal = slices.reduce((sum, slice) => sum + slice.current, 0);
  const comparisonTotal = slices.reduce((sum, slice) => sum + slice.comparison, 0);
  const sliceColors = slices.map((slice) => slice.color);

  function amountLabel(amount: number, total: number) {
    return total ? euro.format(amount / 100) + " · " + percent.format(amount / total) : euro.format(0);
  }

  return (
    <div className="space-y-3">
      <div className={comparison ? "grid grid-cols-2 gap-3" : ""}>
        <Ring label={currentLabel} amounts={slices.map((slice) => slice.current)} colors={sliceColors} unavailable={unavailable} />
        {comparison && <Ring label={comparisonLabel} amounts={slices.map((slice) => slice.comparison)} colors={sliceColors} unavailable={unavailable} />}
      </div>
      {slices.length > 0 && <ul className="divide-y">
        {slices.map((slice, index) => (
          <li key={index} className="space-y-1 py-2 text-sm">
            <div className="flex items-start gap-2 font-medium">
              <span aria-hidden="true" className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
              <span className="min-w-0 break-words">{slice.label}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pl-5 text-xs tabular-nums text-muted-foreground">
              <span>{currentLabel} · {amountLabel(slice.current, currentTotal)}</span>
              {comparison && <span>{comparisonLabel} · {amountLabel(slice.comparison, comparisonTotal)}</span>}
            </div>
          </li>
        ))}
      </ul>}
      {amounts.some((amount) => amount.current < 0 || amount.comparison < 0) && (
        <p className="text-xs text-muted-foreground">Labels met een negatief totaal staan buiten de grafiek. De maandtotalen tellen ze mee.</p>
      )}
    </div>
  );
}

export function SpendingChartCard({ month, currentMonth, categories, comparison, historyParams, hasError }: {
  month: string;
  currentMonth: string;
  categories: Map<string | null, ExpenseCategoryTotals>;
  comparison: PreviousMonth | null;
  historyParams: URLSearchParams;
  hasError: boolean;
}) {
  return (
    <aside aria-labelledby="spending-chart-heading" className="min-w-0 space-y-5 rounded-3xl border bg-card p-4 shadow-sm sm:p-5 xl:col-start-2 xl:row-start-1 xl:row-span-3">
      <h2 id="spending-chart-heading" className="scroll-mt-4 text-lg font-bold tracking-tight sm:text-xl">
        Uitgaven per label
      </h2>
      <SpendingChart
        month={month}
        categories={hasError ? new Map() : categories}
        comparison={hasError && comparison ? { ...comparison, categoryExpenses: new Map() } : comparison}
        unavailable={hasError}
      />
      {hasError ? (
        <p role="alert" className="text-sm text-muted-foreground">De uitgaven voor deze grafiek konden niet worden geladen.</p>
      ) : (
        <form method="get" action="/protected#spending-chart-heading" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t pt-3">
          {Array.from(historyParams, ([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <input type="hidden" name="month" value={month} />
          <label className="min-w-0 text-sm">
            Vergelijk met
            <input key={comparison?.month ?? month} type="month" name="compare" defaultValue={comparison?.month}
              min="0001-01" max={currentMonth} required className="mt-1 block h-11 w-full rounded-lg border bg-background px-2.5" />
          </label>
          <button type="submit" className="h-11 rounded-lg border px-3 text-sm font-medium hover:bg-accent">Vergelijken</button>
        </form>
      )}
    </aside>
  );
}
