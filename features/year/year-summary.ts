import { allocateExpenseCategories } from "../month/expense-breakdown.ts";

export type YearBooking = {
  type: string; amount_cents: number; transaction_date: string; category: string | null; receipt_items: unknown;
};
export type YearLabel = { label: string | null; cents: number; bookedCents: number; previousCents: number };

// A running year is compared with the same days of the year before.
export function summariseYear(bookings: YearBooking[], year: number, today: string) {
  const running = today.startsWith(year + "-");
  const until = running ? year - 1 + today.slice(4) : year - 1 + "-12-31";
  const months = Array.from({ length: 12 }, () => ({ income: 0, expenses: 0 }));
  const previous = { income: 0, expenses: 0, any: false };
  const labels = new Map<string | null, YearLabel>();
  for (const row of bookings) {
    const current = row.transaction_date.startsWith(year + "-");
    if (!current && row.transaction_date > until) continue;
    const kind = row.type === "income" ? "income" : "expenses";
    if (current) months[Number(row.transaction_date.slice(5, 7)) - 1][kind] += row.amount_cents;
    else {
      previous[kind] += row.amount_cents;
      previous.any = true;
    }
    if (kind === "income") continue;
    for (const part of allocateExpenseCategories(row.amount_cents, row.category?.trim() || null, row.receipt_items)) {
      const total = labels.get(part.category) ?? { label: part.category, cents: 0, bookedCents: 0, previousCents: 0 };
      if (current) {
        total.cents += part.amountCents;
        if (part.source === "bookedCents") total.bookedCents += part.amountCents;
      } else total.previousCents += part.amountCents;
      labels.set(part.category, total);
    }
  }
  const used = months.flatMap(({ income, expenses }, index) => (income || expenses ? [index] : []));
  const last = running ? Number(today.slice(5, 7)) - 1 : 11;
  const span = used.length ? Math.max(last, used[used.length - 1]) - used[0] + 1 : 0;
  const income = months.reduce((sum, month) => sum + month.income, 0);
  const expenses = months.reduce((sum, month) => sum + month.expenses, 0);
  return {
    months, income, expenses, previous: previous.any ? previous : null, running,
    average: span ? Math.round(expenses / span) : 0,
    labels: [...labels.values()].filter((total) => total.cents > 0).sort((a, b) => b.cents - a.cents),
  };
}
