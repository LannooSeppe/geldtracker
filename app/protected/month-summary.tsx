import { TransactionCalendar } from "./transaction-calendar";
import type { CalendarDay } from "./calendar-data";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronDown, CirclePlus, Repeat, Wallet, ChevronLeft, ChevronRight, Target } from "lucide-react";
import Link from "next/link";
import { MonthComparison, type PreviousMonth } from "./month-comparison";
import { monthDate, shiftMonth } from "./monthly-calendar";
import { monthlyExpensesHref } from "./monthly-expenses-href";
import { CalendarField } from "./calendar-field";
import type { ExpenseCategoryTotals } from "./expense-breakdown";
import { budgetStatus } from "./monthly-targets";

type MonthSummaryProps = {
  calendar: Record<string, CalendarDay>;
  today: string;
  income: number;
  expenses: number;
  expenseCategories: Map<string | null, ExpenseCategoryTotals>;
  previous: PreviousMonth | null;
  month: string;
  currentMonth: string;
  historyParams: URLSearchParams;
  savings: number;
  savingsGoal: number;
  savingsPaused: boolean;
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

export function MonthSummary({
  calendar,
  today,
  income,
  expenses,
  expenseCategories,
  previous,
  month,
  currentMonth,
  historyParams,
  savings,
  savingsGoal,
  savingsPaused,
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
      <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
        <CalendarDays aria-hidden size={20} className="text-primary" /> Maandoverzicht
      </h2>
      <nav aria-label="Maanden" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1">
        {month > "0001-01" ? (
          <Link href={monthHref(shiftMonth(month, -1))} prefetch={false} className={monthArrowClass} aria-label="Vorige maand">
            <ChevronLeft aria-hidden size={18} />
          </Link>
        ) : <span className="w-11" />}
        <details key={month} className="group min-w-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1 rounded-xl text-sm font-semibold hover:bg-accent [&::-webkit-details-marker]:hidden">
            {monthDate(month).toLocaleDateString("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" })}
            <ChevronDown aria-hidden size={15} className="group-open:rotate-180" />
          </summary>
          <form method="get" action="/protected#maandoverzicht" className="-mx-12 mt-2 flex flex-wrap items-end gap-2">
            {Array.from(historyParams, ([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <label className="min-w-0 grow basis-44 text-sm">Kies maand
              <CalendarField type="month" name="month" defaultValue={month} min="0001-01" max={currentMonth} required />
            </label>
            <button type="submit" className="h-11 grow rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground">Tonen</button>
          </form>
        </details>
        {month < currentMonth ? (
          <Link href={monthHref(shiftMonth(month, 1))} prefetch={false} className={monthArrowClass} aria-label="Volgende maand">
            <ChevronRight aria-hidden size={18} />
          </Link>
        ) : <button disabled className={monthArrowClass + " opacity-30"} aria-label="Volgende maand"><ChevronRight aria-hidden size={18} /></button>}
        {month !== currentMonth && <Link href={monthHref(currentMonth)} prefetch={false} className="col-span-full justify-self-center rounded-lg px-3 py-2 text-sm text-primary hover:bg-accent">Deze maand</Link>}
      </nav>
      {!hasError && <TransactionCalendar key={month} month={month} today={today} days={calendar} />}

      {hasError ? (
        <p role="alert">Je maandtotalen konden niet worden geladen.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-y-4 rounded-2xl border bg-background/60 p-4 text-sm tabular-nums">
          <div className="col-span-full">
            <dt className="text-muted-foreground">Maandsaldo</dt>
            <dd className="mt-1 break-words text-3xl font-bold tracking-tight">
              {income < expenses && "−"}{euro.format(Math.abs(income - expenses) / 100)}
            </dd>
          </div>
          <div className="min-w-0 pr-2">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowDownLeft aria-hidden size={16} className="text-emerald-600 dark:text-emerald-400" /> Inkomsten
            </dt>
            <dd className="mt-1 break-words text-base font-semibold">{euro.format(income / 100)}</dd>
          </div>
          <div className="min-w-0 border-l pl-3">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowUpRight aria-hidden size={16} className="text-rose-600 dark:text-rose-400" /> Uitgaven
            </dt>
            <dd className="mt-1 break-words text-base font-semibold">{euro.format(expenses / 100)}</dd>
          </div>
          {hasSavingsAccount && !targetsError && (
            <div className="col-span-full space-y-2 break-words border-t pt-3">
              <dt className="flex flex-wrap items-center gap-2 font-semibold">
                <Target aria-hidden size={17} className="text-primary" /> Spaardoel
                {savingsPaused && <span className="ml-auto rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">Gepauzeerd</span>}
              </dt>
              {savingsPaused ? (
                <dd className="text-muted-foreground">{euro.format(Math.abs(savings) / 100)} {savings < 0 ? "netto opgenomen" : "netto gespaard"}</dd>
              ) : (
                <dd className="space-y-2">
                  <p>{euro.format(savings / 100)} van {euro.format(savingsGoal / 100)}</p>
                  <Meter label="Spaardoel" amount={savings} limit={savingsGoal} />
                  <p className="text-xs text-muted-foreground">{savings >= savingsGoal ? "Spaardoel bereikt" : "Nog " + euro.format((savingsGoal - savings) / 100) + " te sparen"}</p>
                </dd>
              )}
            </div>
          )}
        </dl>
      )}
      <div className="grid grid-cols-2 gap-2 text-sm font-medium">
        <Link href={"/protected/budgets?month=" + month} prefetch={false} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border hover:bg-accent">
          <Wallet aria-hidden size={16} className="text-primary" /> Budgetten
        </Link>
        <Link href="/protected/recurring-expenses" prefetch={false} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border hover:bg-accent">
          <Repeat aria-hidden size={16} className="text-primary" /> Vaste kosten
        </Link>
      </div>
      {targetsError && <p role="status" className="text-sm text-muted-foreground">Budgetinstellingen konden niet worden geladen.</p>}
      {!hasError && !targetsError && categoryBudgets.size > 0 && (
        <details open className="group border-t">
          <summary className={row}>Categoriebudgetten <ChevronDown aria-hidden size={17} className="group-open:rotate-180" /></summary>
          <ul className="space-y-3">
            {Array.from(categoryBudgets, ([category, budget]) => {
              const allocation = expenseCategories.get(category);
              const spent = (allocation?.bookedCents ?? 0) + (allocation?.receiptCents ?? 0);
              const status = budgetStatus(spent, budget);
              const difference = budget - spent;

              return (
                <li key={category} className="space-y-1">
                  <div className="flex flex-wrap justify-between gap-x-3 text-sm">
                    <span className="min-w-0 break-words">{category}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {euro.format(spent / 100)} / {euro.format(budget / 100)}
                    </span>
                  </div>
                  <Meter label={"Budget " + category} amount={spent} limit={budget}
                    color={status === "over" ? "bg-destructive" : status === "near" || status === "reached" ? "bg-amber-500" : "bg-primary"} />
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
        </details>
      )}
      {!hasError && expenses > 0 && expenseCategories.size > 0 && (
        <details className="group border-t">
          <summary className={row}>Uitgaven per categorie ({expenseCategories.size}) <ChevronDown aria-hidden size={17} className="group-open:rotate-180" /></summary>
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
                    className="flex flex-wrap items-center justify-between gap-x-2 py-2 text-sm"
                  >
                    <div className="min-w-0 break-words">
                      {categoryHref ? (
                        <Link href={categoryHref} prefetch={false} className="inline-flex min-h-10 items-center font-medium hover:underline">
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
                          title="Budget instellen"
                          className="inline-grid size-10 place-items-center rounded-xl align-middle text-primary hover:bg-accent"
                        >
                          <CirclePlus aria-hidden size={17} />
                        </Link>
                      )}
                      {receiptHref && bookedCents !== 0 && (
                        <Link href={receiptHref} prefetch={false} className="ml-2 text-xs underline">
                          Bekijk bonnen met dit label
                        </Link>
                      )}
                    </div>
                    <div className="ml-auto text-right tabular-nums">
                      {euro.format(amount / 100)}
                      <span className="ml-2 text-muted-foreground">
                        {percent.format(amount / expenses)}
                      </span>
                    </div>
                  </li>
                );
              })}
          </ul>
          <Link href={monthlyExpensesHref(month)} prefetch={false} className="block rounded-xl bg-accent p-3 text-center text-sm font-medium text-primary">Alle uitgaven bekijken</Link>
        </details>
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
    </section>
  );
}

const row = "flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 pt-2 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden";

function Meter({ label, amount, limit, color = "bg-primary" }: {
  label: string; amount: number; limit: number; color?: string;
}) {
  const value = limit > 0 ? Math.max(0, Math.min(100, Math.round(100 * amount / limit))) : 0;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}
      className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
      <div className={"h-full rounded-full " + color} style={{ width: value + "%" }} />
    </div>
  );
}
