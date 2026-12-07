import type { ExpenseCategoryTotals } from "./expense-breakdown";
import { monthDate } from "./monthly-calendar";
import type { PreviousMonth } from "./month-comparison";

const colors = ["#0f9f92", "#7165e7", "#e36c57", "#d59724", "#3b8bd8", "#a94fb1", "#78879a"];
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const monthLabel = new Intl.DateTimeFormat("nl-BE", { month: "short", year: "numeric", timeZone: "UTC" });
const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 1 });

type Slice = { label: string; color: string; current: number; comparison: number };

function Ring({ label, amounts, colors }: { label: string; amounts: number[]; colors: string[] }) {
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
        className="mx-auto grid aspect-square w-full max-w-36 place-items-center rounded-full bg-muted"
        style={total ? { backgroundImage: "conic-gradient(" + segments.join(", ") + ")" } : undefined}
      >
        <span className="h-[60%] w-[60%] rounded-full bg-card" />
      </div>
      <p className="text-sm font-medium">{label}</p>
      {!total && <p className="text-xs text-muted-foreground">Geen uitgaven</p>}
    </div>
  );
}

export function SpendingChart({ month, categories, comparison }: {
  month: string;
  categories: Map<string | null, ExpenseCategoryTotals>;
  comparison: PreviousMonth | null;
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

  if (!slices.length) return <p className="text-sm text-muted-foreground">Geen uitgaven om te tonen voor deze maandkeuze.</p>;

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
        <Ring label={currentLabel} amounts={slices.map((slice) => slice.current)} colors={sliceColors} />
        {comparison && <Ring label={comparisonLabel} amounts={slices.map((slice) => slice.comparison)} colors={sliceColors} />}
      </div>
      <ul className="divide-y">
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
      </ul>
      {amounts.some((amount) => amount.current < 0 || amount.comparison < 0) && (
        <p className="text-xs text-muted-foreground">Labels met een negatief totaal staan buiten de grafiek. De maandtotalen tellen ze mee.</p>
      )}
    </div>
  );
}
