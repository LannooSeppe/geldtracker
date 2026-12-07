import { monthDate } from "./monthly-calendar";

export type PreviousMonth = {
  month: string;
  income: number;
  expenses: number;
  categoryExpenses: Map<string | null, number>;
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
    return { category, difference: total - (previous.categoryExpenses.get(category) ?? 0) };
  }).filter(({ difference }) => difference !== 0)
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference));

  return (
    <details className="space-y-3 border-t pt-3">
      <summary className="cursor-pointer font-semibold">Bekijk verschillen per maand</summary>
      {(month === currentMonth || previous.month === currentMonth) && (
        <p className="text-sm text-muted-foreground">De lopende maand telt mee tot vandaag.</p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b text-right">
              <th scope="col" className="p-2 text-left">Totaal</th>
              <th scope="col" className="p-2">{monthLabel.format(monthDate(month))}</th>
              <th scope="col" className="p-2">{monthLabel.format(monthDate(previous.month))}</th>
              <th scope="col" className="p-2">Verschil</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, current, before }) => (
              <tr key={label} className="border-b text-right">
                <th scope="row" className="p-2 text-left font-medium">{label}</th>
                <td className="whitespace-nowrap p-2">{euro.format(current / 100)}</td>
                <td className="whitespace-nowrap p-2">{euro.format(before / 100)}</td>
                <td className="whitespace-nowrap p-2">{signedEuro.format((current - before) / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
