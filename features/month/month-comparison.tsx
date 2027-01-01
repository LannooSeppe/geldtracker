import { ChevronDown } from "lucide-react";
import { monthDate } from "@/lib/monthly-calendar";
import type { ExpenseCategoryTotals } from "./expense-breakdown";

export type PreviousMonth = {
  month: string;
  income: number;
  expenses: number;
  categoryExpenses: Map<string | null, ExpenseCategoryTotals>;
};

const monthLabel = new Intl.DateTimeFormat("nl-BE", {
  timeZone: "UTC", month: "long", year: "numeric",
});
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const signedEuro = new Intl.NumberFormat("nl-BE", {
  style: "currency", currency: "EUR", signDisplay: "exceptZero",
});

export function MonthComparison({
  month,
  currentMonth,
  income,
  expenses,
  categoryExpenses,
  previous,
}: {
  month: string;
  currentMonth: string;
  income: number;
  expenses: number;
  categoryExpenses: Map<string | null, { bookedCents: number; receiptCents: number }>;
  previous: PreviousMonth;
}) {
  const rows = [
    { label: "Inkomsten", current: income, before: previous.income },
    { label: "Uitgaven", current: expenses, before: previous.expenses },
    { label: "Saldo", current: income - expenses, before: previous.income - previous.expenses },
  ];
  const categories = new Set([...categoryExpenses.keys(), ...previous.categoryExpenses.keys()]);
  const differences = Array.from(categories, (category) => {
    const current = categoryExpenses.get(category);
    const total = (current?.bookedCents ?? 0) + (current?.receiptCents ?? 0);
    const before = previous.categoryExpenses.get(category);
    return { category, difference: total - (before?.bookedCents ?? 0) - (before?.receiptCents ?? 0) };
  }).filter(({ difference }) => difference !== 0)
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));

  return (
    <details className="animated-disclosure group space-y-3 border-t">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 pt-2 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">Vergelijk met {monthLabel.format(monthDate(previous.month))}<ChevronDown aria-hidden size={17} className="group-open:rotate-180" /></summary>
      {(month === currentMonth || previous.month === currentMonth) && (
        <p className="text-sm text-muted-foreground">De lopende maand bevat alle transacties die al zijn ingevoerd.</p>
      )}
      <ul className="space-y-2">
        {rows.map(({ label, current, before }) => (
          <li key={label} className="min-w-0 rounded-xl bg-muted p-3">
            <h4 className="mb-1.5 text-sm font-semibold">{label}</h4>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-x-3 gap-y-2">
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{monthLabel.format(monthDate(month))}</dt>
                <dd className="break-words text-sm tabular-nums">{euro.format(current / 100)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{monthLabel.format(monthDate(previous.month))}</dt>
                <dd className="break-words text-sm tabular-nums">{euro.format(before / 100)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Verschil</dt>
                <dd className="break-words text-sm font-semibold tabular-nums">{signedEuro.format((current - before) / 100)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      {differences.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">Verschil in uitgaven per categorie</h3>
          <ul className="divide-y">
            {differences.map(({ category, difference }) => (
              <li key={category ?? ""} className="flex items-start justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 break-words">{category ?? "Zonder categorie"}</span>
                <span className="shrink-0 tabular-nums">{signedEuro.format(difference / 100)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}
