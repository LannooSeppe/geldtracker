import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Target } from "lucide-react";
import Link from "next/link";
import { MonthComparison, type PreviousMonth } from "./month-comparison";
import { lastDayOfMonth, shiftMonth } from "./monthly-calendar";
import type { ExpenseCategoryTotals } from "./expense-breakdown";
import { budgetStatus } from "./monthly-targets";
import { SpendingChart } from "./spending-chart";

type MonthSummaryProps = {
  income: number;
  expenses: number;
  expenseCategories: Map<string | null, ExpenseCategoryTotals>;
  previous: PreviousMonth | null;
  month: string;
  currentMonth: string;
  historyParams: URLSearchParams;
  savings: number;
  savingsGoal: number;
  categoryBudgets: Map<string, number>;
  targetsError: boolean;
  hasSavingsAccount: boolean;
  hasError: boolean;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

const percent = new Intl.NumberFormat("nl-BE", { style: "percent" });
const monthArrowClass = "grid h-11 w-11 shrink-0 place-items-center rounded-xl border bg-background hover:bg-accent";

function monthlyExpensesHref(
  month: string,
  filters: { category?: string; receiptCategory?: string } = {},
) {
  const firstDay = month + "-01";

  const params = new URLSearchParams({
    type: "expense",
    from: firstDay,
    to: lastDayOfMonth(month),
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
  previous,
  month,
  currentMonth,
  historyParams,
  savings,
  savingsGoal,
  categoryBudgets,
  targetsError,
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
    <section id="maandoverzicht" className="min-w-0 scroll-mt-4 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
          <CalendarDays aria-hidden="true" className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
          Maandoverzicht
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link href={"/protected/budgets?month=" + month} prefetch={false} className="rounded-full bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200 dark:hover:bg-indigo-900">
            Budgetten instellen
          </Link>
          <Link href="/protected/recurring-expenses" prefetch={false} className="rounded-full bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200 dark:hover:bg-indigo-900">
            Vaste kosten
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-2">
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
        <nav aria-label="Maanden" className="flex flex-wrap items-center gap-2 text-sm">
          {month > "0001-01" && (
            <Link href={monthHref(shiftMonth(month, -1))} prefetch={false} className={monthArrowClass} aria-label="Vorige maand" title="Vorige maand">
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </Link>
          )}
          {month < currentMonth && (
            <>
              <Link href={monthHref(shiftMonth(month, 1))} prefetch={false} className={monthArrowClass} aria-label="Volgende maand" title="Volgende maand">
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
              </Link>
              {shiftMonth(month, 1) !== currentMonth && (
                <Link href={monthHref(currentMonth)} prefetch={false} className="underline">
                  Deze maand
                </Link>
              )}
            </>
          )}
        </nav>
      </div>

      {hasError ? (
        <p role="alert">Je maandtotalen konden niet worden geladen.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-2xl bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
            <dt className="flex flex-wrap items-center gap-1 text-sm font-medium">
              <ArrowDownLeft aria-hidden="true" className="h-4 w-4" />
              Inkomsten
            </dt>
            <dd className="mt-1 break-words text-base font-bold tabular-nums sm:text-lg">{euro.format(income / 100)}</dd>
          </div>
          <div className="min-w-0 rounded-2xl bg-rose-50 p-3 text-rose-950 dark:bg-rose-950 dark:text-rose-100">
            <dt className="flex flex-wrap items-center gap-1 text-sm font-medium">
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              Uitgaven
            </dt>
            <dd className="mt-1 break-words text-base font-bold tabular-nums sm:text-lg">{euro.format(expenses / 100)}</dd>
          </div>
          <div className="col-span-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-2xl bg-muted p-3">
            <dt className="text-sm font-medium">Inkomsten min uitgaven</dt>
            <dd className="min-w-0 break-words text-lg font-bold tabular-nums">{euro.format((income - expenses) / 100)}</dd>
          </div>

          {hasSavingsAccount && (
            <div className="col-span-2 space-y-1 break-words rounded-2xl bg-indigo-50 p-3 dark:bg-indigo-950">
              <dt className="flex items-center gap-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200">
                <Target aria-hidden="true" className="h-4 w-4" />
                Spaardoel
              </dt>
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
      {!hasError && (
        <section className="space-y-3 border-t pt-4" aria-labelledby="spending-chart-heading">
          <h3 id="spending-chart-heading" className="font-semibold">Uitgaven per label</h3>
          <form method="get" action="/protected#spending-chart-heading" className="flex flex-wrap items-end gap-2">
            {Array.from(historyParams, ([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <input type="hidden" name="month" value={month} />
            <label className="text-sm">
              Vergelijk met
              <input key={previous?.month ?? month} type="month" name="compare" defaultValue={previous?.month}
                min="0001-01" max={currentMonth} required className="mt-1 block rounded-lg border bg-background p-2" />
            </label>
            <button type="submit" className="min-h-11 rounded-lg border px-3 text-sm font-medium hover:bg-accent">Vergelijken</button>
          </form>
          <SpendingChart month={month} categories={expenseCategories} comparison={previous} />
        </section>
      )}
      {!hasError && previous && (
        <MonthComparison
          month={month}
          currentMonth={currentMonth}
          income={income}
          expenses={expenses}
          categoryExpenses={expenseCategories}
          previous={previous}
        />
      )}
      {targetsError && <p role="status" className="text-sm text-muted-foreground">Budgetinstellingen konden niet worden geladen.</p>}
      {!hasError && !targetsError && categoryBudgets.size > 0 && (
        <div className="space-y-2 border-t pt-3">
          <h3 className="font-semibold">Categoriebudgetten</h3>
          <ul className="space-y-3">
            {Array.from(categoryBudgets, ([category, budget]) => {
              const allocation = expenseCategories.get(category);
              const spent = (allocation?.bookedCents ?? 0) + (allocation?.receiptCents ?? 0);
              const status = budgetStatus(spent, budget);
              const difference = budget - spent;

              return (
                <li key={category} className="space-y-1">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words">{category}</span>
                    <span className="shrink-0 tabular-nums">
                      {euro.format(spent / 100)} / {euro.format(budget / 100)}
                    </span>
                  </div>
                  <progress
                    aria-label={"Budget " + category}
                    value={Math.max(0, Math.min(spent, budget))}
                    max={budget}
                    className="h-2 w-full accent-current"
                  />
                  <p className={status === "over" ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
                    {status === "over"
                      ? euro.format(-difference / 100) + " over budget"
                      : status === "reached"
                        ? "Budget bereikt"
                        : status === "near"
                          ? "Bijna aan je budget · " + euro.format(difference / 100) + " over"
                          : euro.format(difference / 100) + " beschikbaar"}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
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
                      {category && !targetsError && !categoryBudgets.has(category) && amount > 0 && (
                        <Link
                          href={"/protected/budgets?" + new URLSearchParams({ month, category }).toString()}
                          prefetch={false}
                          aria-label={"Budget instellen voor " + category}
                          className="ml-2 text-xs underline"
                        >
                          Stel budget in
                        </Link>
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
