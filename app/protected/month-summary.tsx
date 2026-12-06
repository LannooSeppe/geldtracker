import Link from "next/link";
import type { ExpenseCategoryTotals } from "./expense-breakdown";

type MonthSummaryProps = {
  income: number;
  expenses: number;
  expenseCategories: Map<string | null, ExpenseCategoryTotals>;
  month: string;
  currentMonth: string;
  historyParams: URLSearchParams;
  savings: number;
  savingsGoal: number;
  hasSavingsAccount: boolean;
  hasError: boolean;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

const percent = new Intl.NumberFormat("nl-BE", { style: "percent" });

function monthDate(month: string) {
  return new Date(month + "-01T00:00:00Z");
}

function shiftMonth(month: string, offset: number) {
  const date = monthDate(month);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

function monthlyExpensesHref(
  month: string,
  filters: { category?: string; receiptCategory?: string } = {},
) {
  const firstDay = month + "-01";
  const lastDay = monthDate(month);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);

  const params = new URLSearchParams({
    type: "expense",
    from: firstDay,
    to: lastDay.toISOString().slice(0, 10),
    month,
  });
  if (filters.category) params.set("category", filters.category);
  if (filters.receiptCategory) params.set("receiptCategory", filters.receiptCategory);
  return "/protected?" + params.toString() + "#recente-transacties";
}

export function MonthSummary({
  income,
  expenses,
  expenseCategories,
  month,
  currentMonth,
  historyParams,
  savings,
  savingsGoal,
  hasSavingsAccount,
  hasError,
}: MonthSummaryProps) {
  function monthHref(target: string) {
    const params = new URLSearchParams(historyParams);
    if (target !== currentMonth) params.set("month", target);
    const query = params.toString();
    return "/protected" + (query ? "?" + query : "") + "#maandoverzicht";
  }

  return (
    <section id="maandoverzicht" className="space-y-3 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Maandoverzicht</h2>

      <form method="get" action="/protected#maandoverzicht" className="flex flex-wrap items-end gap-2">
        {Array.from(historyParams, ([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <label className="text-sm">
          Maand
          <input
            type="month"
            name="month"
            defaultValue={month}
            min="0001-01"
            max={currentMonth}
            required
            className="mt-1 block rounded border bg-background p-2"
          />
        </label>
        <button type="submit" className="rounded border px-3 py-2 text-sm font-medium">
          Tonen
        </button>
      </form>
      <nav aria-label="Maanden" className="flex flex-wrap gap-3 text-sm">
        {month > "0001-01" && (
          <Link href={monthHref(shiftMonth(month, -1))} prefetch={false} className="underline">
            Vorige maand
          </Link>
        )}
        {month < currentMonth && (
          <>
            <Link href={monthHref(shiftMonth(month, 1))} prefetch={false} className="underline">
              Volgende maand
            </Link>
            {shiftMonth(month, 1) !== currentMonth && (
              <Link href={monthHref(currentMonth)} prefetch={false} className="underline">
                Deze maand
              </Link>
            )}
          </>
        )}
      </nav>

      {hasError ? (
        <p role="alert">Je maandtotalen konden niet worden geladen.</p>
      ) : (
        <dl className="space-y-2">
          <div className="flex justify-between gap-3">
            <dt>Inkomsten</dt>
            <dd>{euro.format(income / 100)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Uitgaven</dt>
            <dd>{euro.format(expenses / 100)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
            <dt>Inkomsten min uitgaven</dt>
            <dd>{euro.format((income - expenses) / 100)}</dd>
          </div>

          {hasSavingsAccount && (
            <div className="space-y-1 border-t pt-2">
              <dt>Spaardoel</dt>
              <dd className="font-semibold">
                {euro.format(savings / 100)} van {euro.format(savingsGoal / 100)}
              </dd>
              <dd className="text-sm text-muted-foreground">
                {savings >= savingsGoal
                  ? "Spaardoel bereikt"
                  : `Nog ${euro.format((savingsGoal - savings) / 100)} te sparen`}
              </dd>
            </div>
          )}
        </dl>
      )}
      {!hasError && expenses > 0 && expenseCategories.size > 0 && (
        <div className="space-y-2 border-t pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">Uitgaven per categorie</h3>
            <Link href={monthlyExpensesHref(month)} prefetch={false} className="text-sm underline">
              Bekijk uitgaven
            </Link>
          </div>
          <ul className="divide-y">
            {Array.from(expenseCategories)
              .map(([category, { bookedCents, receiptCents }]) => ({
                category,
                bookedCents,
                receiptCents,
                amount: bookedCents + receiptCents,
              }))
              .sort((a, b) =>
                b.amount - a.amount || (a.category ?? "").localeCompare(b.category ?? "", "nl-BE"),
              )
              .map(({ category, bookedCents, receiptCents, amount }) => {
                const bookedHref = category ? monthlyExpensesHref(month, { category }) : null;
                const receiptHref = category && receiptCents !== 0
                  ? monthlyExpensesHref(month, { receiptCategory: category })
                  : null;
                const categoryHref = bookedCents === 0 && receiptHref ? receiptHref : bookedHref;

                return (
                  <li
                    key={category ?? ""}
                    className="flex items-start justify-between gap-3 py-2 text-sm"
                  >
                    <div className="min-w-0 break-words">
                      {categoryHref ? (
                        <Link href={categoryHref} prefetch={false} className="underline">
                          {category}
                        </Link>
                      ) : (
                        <span>Zonder categorie</span>
                      )}
                      {receiptHref && bookedCents !== 0 && (
                        <Link href={receiptHref} prefetch={false} className="ml-2 text-xs underline">
                          Bekijk bonnen met dit label
                        </Link>
                      )}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      {euro.format(amount / 100)}
                      <span className="ml-2 text-muted-foreground">
                        {percent.format(amount / expenses)}
                      </span>
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </section>
  );
}