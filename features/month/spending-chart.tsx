import Form from "next/form";
import { isCustomLabelColor, labelSwatches, type SavedLabel } from "@/features/labels/label-style";
import type { ExpenseCategoryTotals } from "./expense-breakdown";
import { monthDate } from "@/lib/monthly-calendar";
import type { PreviousMonth } from "./month-comparison";
import { SpendingRing } from "./spending-ring";
import { monthlyExpensesHref } from "./monthly-expenses-href";
import { CalendarField } from "@/components/calendar-field";

const colors = ["#e34f65", "#438acb", "#22a68a", "#d89b2f", "#9369db", "#d4783f", "#78879a"];
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const monthLabel = new Intl.DateTimeFormat("nl-BE", { month: "short", year: "numeric", timeZone: "UTC" });
const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 1 });

type Slice = { label: string; color: string; current: number; comparison: number; members: (string | null)[] };

function totalExpense(totals?: ExpenseCategoryTotals) {
  return (totals?.bookedCents ?? 0) + (totals?.receiptCents ?? 0);
}

export function SpendingChart({ month, categories, comparison, savedLabels, unavailable = false }: {
  month: string;
  categories: Map<string | null, ExpenseCategoryTotals>;
  comparison: PreviousMonth | null;
  savedLabels: SavedLabel[];
  unavailable?: boolean;
}) {
  const labels = new Set([...categories.keys(), ...(comparison?.categoryExpenses.keys() ?? [])]);
  const amounts = Array.from(labels, (category) => {
    return {
      category,
      label: category ?? "Zonder categorie",
      current: totalExpense(categories.get(category)),
      comparison: totalExpense(comparison?.categoryExpenses.get(category)),
    };
  });

  const positive = amounts.map((part) => ({
    ...part, current: Math.max(0, part.current), comparison: Math.max(0, part.comparison),
  })).filter(({ current, comparison }) => current || comparison)
    .sort((a, b) => Math.max(b.current, b.comparison) - Math.max(a.current, a.comparison) || a.label.localeCompare(b.label, "nl-BE"));
  const byName = new Map(savedLabels.map(({ name, color }) => [
    name.toLocaleLowerCase("nl-BE"), isCustomLabelColor(color) ? color : labelSwatches[color],
  ]));
  const slices: Slice[] = positive.slice(0, 6).map((part, index) => ({
    ...part, color: byName.get(part.label.toLocaleLowerCase("nl-BE")) ?? colors[index], members: [part.category],
  }));
  if (positive.length > 6) {
    const remaining = positive.slice(6);
    slices.push({
      label: "Overige labels", color: colors[6],
      current: remaining.reduce((sum, slice) => sum + slice.current, 0),
      comparison: remaining.reduce((sum, slice) => sum + slice.comparison, 0),
      members: remaining.map((slice) => slice.category),
    });
  }

  const currentLabel = monthLabel.format(monthDate(month));
  const comparisonLabel = comparison ? monthLabel.format(monthDate(comparison.month)) : "";
  const currentTotal = slices.reduce((sum, slice) => sum + slice.current, 0);
  const comparisonTotal = slices.reduce((sum, slice) => sum + slice.comparison, 0);
  function ringSegments(monthKey: "current" | "comparison", targetMonth: string, totalsByCategory: typeof categories) {
    const summary = { month, compare: comparison?.month };
    return slices
      .filter((slice) => slice[monthKey] > 0)
      .map(({ label, color, members, [monthKey]: amount }) => ({
        label, color, amount,
        links: members.flatMap((category) => {
          const totals = totalsByCategory.get(category);
          if (!totals || totalExpense(totals) <= 0) return [];
          if (category === null) {
            return [{ text: "Alle uitgaven", href: monthlyExpensesHref(targetMonth, {}, summary) }];
          }
          const groupLabel = members.length > 1 ? category : "Bekijk transacties";
          const links = [];
          if (totals.bookedCents !== 0) {
            links.push({ text: groupLabel, href: monthlyExpensesHref(targetMonth, { category }, summary) });
          }
          if (totals.receiptCents !== 0) {
            links.push({
              text: totals.bookedCents === 0 && members.length === 1 ? "Bekijk bonnen" : category + " op bonnen",
              href: monthlyExpensesHref(targetMonth, { receiptCategory: category }, summary),
            });
          }
          return links;
        }),
      }));
  }

  function amountLabel(amount: number, total: number) {
    return total ? euro.format(amount / 100) + " · " + percent.format(amount / total) : euro.format(0);
  }

  return (
    <div key={month + ":" + (comparison?.month ?? "")} className="spending-chart space-y-3">
      <div className={comparison ? "grid grid-cols-2 gap-3" : ""}>
        <SpendingRing label={currentLabel} segments={ringSegments("current", month, categories)} unavailable={unavailable} />
        {comparison && <SpendingRing label={comparisonLabel}
          segments={ringSegments("comparison", comparison.month, comparison.categoryExpenses)} unavailable={unavailable} />}
      </div>
      {slices.length > 0 && <ul className="divide-y">
        {slices.map((slice, index) => (
          <li
            key={index}
            className="spending-legend-entry space-y-1 py-2 text-sm"
            style={{ animationDelay: `calc(var(--spending-sweep-start) + var(--spending-sweep-duration) + ${index * 35}ms)` }}
          >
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

export function SpendingChartCard({ month, currentMonth, categories, comparison, savedLabels, hasError }: {
  month: string;
  currentMonth: string;
  categories: Map<string | null, ExpenseCategoryTotals>;
  comparison: PreviousMonth | null;
  savedLabels: SavedLabel[];
  hasError: boolean;
}) {
  return (
    <aside aria-labelledby="spending-chart-heading" className="min-w-0 space-y-5 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <h2 id="spending-chart-heading" className="scroll-mt-4 text-lg font-bold tracking-tight sm:text-xl">
        Uitgaven per label
      </h2>
      <SpendingChart
        savedLabels={savedLabels}
        month={month}
        categories={hasError ? new Map() : categories}
        comparison={hasError && comparison ? { ...comparison, categoryExpenses: new Map() } : comparison}
        unavailable={hasError}
      />
      {hasError ? (
        <p role="alert" className="text-sm text-muted-foreground">De uitgaven voor deze grafiek konden niet worden geladen.</p>
      ) : (
        <Form action="/protected/month#spending-chart-heading" prefetch={false} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t pt-3">
          <input type="hidden" name="month" value={month} />
          <label className="min-w-0 text-sm">
            Vergelijk met
            <CalendarField key={comparison?.month ?? month} type="month" name="compare" defaultValue={comparison?.month}
              min="0001-01" max={currentMonth} required />
          </label>
          <button type="submit" className="h-11 rounded-lg border px-3 text-sm font-medium hover:bg-accent">Vergelijken</button>
        </Form>
      )}
    </aside>
  );
}
