import Link from "next/link";
import { monthDate } from "./monthly-calendar";

type PlannedExpense = { id: string; description: string; amount_cents: number; date: string };
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const day = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" });

export function AvailableBudget({ checking, planned, savingsRemaining, repaymentReserve, nextRepaymentReserve, nextMonth, recurringSyncOk }: {
  checking: number | null;
  planned: PlannedExpense[] | null;
  savingsRemaining: number | null;
  repaymentReserve: number | null;
  nextRepaymentReserve: number;
  nextMonth: string;
  recurringSyncOk: boolean;
}) {
  const plannedTotal = planned?.reduce((sum, expense) => sum + expense.amount_cents, 0);
  const available = checking === null || plannedTotal === undefined || savingsRemaining === null || repaymentReserve === null
    ? null
    : checking - plannedTotal - savingsRemaining - repaymentReserve;

  return (
    <section aria-labelledby="available-budget-heading" className="mb-4 space-y-3 rounded-2xl border bg-card p-4 sm:mb-5">
      <div>
        <h2 id="available-budget-heading" className="font-semibold">Nog vrij deze maand</h2>
        {available === null ? (
          <p className="mt-1 text-sm text-muted-foreground">Het vrije maandbudget kon niet worden berekend.</p>
        ) : (
          <p className="mt-1 break-words text-2xl font-bold tabular-nums sm:text-3xl">{euro.format(available / 100)}</p>
        )}
      </div>
      {available !== null && checking !== null && plannedTotal !== undefined && savingsRemaining !== null && repaymentReserve !== null && (
        <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {([
            ["Saldo zichtrekeningen", checking],
            ["Nog te boeken vaste kosten", plannedTotal === 0 ? 0 : -plannedTotal],
            ["Terugbetalingen deze maand", repaymentReserve === 0 ? 0 : -repaymentReserve],
            ["Nog opzij te zetten", savingsRemaining === 0 ? 0 : -savingsRemaining],
          ] as const).map(([label, amount]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 rounded-xl bg-muted p-2.5 sm:block">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words font-medium tabular-nums">{euro.format(amount / 100)}</dd>
            </div>
          ))}
        </dl>
      )}
      {!recurringSyncOk && <p role="status" className="text-sm text-muted-foreground">Automatisch boeken is tijdelijk niet gelukt.</p>}
      {nextRepaymentReserve > 0 && (
        <p className="text-sm text-muted-foreground">
          Geplande terugbetalingen voor {monthFormat.format(monthDate(nextMonth))} – {euro.format(nextRepaymentReserve / 100)}
        </p>
      )}
      {planned && planned.length > 0 && (
        <details className="border-t pt-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Bekijk geplande betalingen</summary>
          <ul className="divide-y text-sm">
            {planned.map((expense) => (
              <li key={expense.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                <span className="min-w-0 break-words">
                  {expense.description} <time className="text-muted-foreground" dateTime={expense.date}>
                    {day.format(new Date(expense.date + "T00:00:00Z"))}
                  </time>
                </span>
                <span className="tabular-nums">{euro.format(expense.amount_cents / 100)}</span>
              </li>
            ))}
          </ul>
          <Link href="/protected/recurring-expenses" prefetch={false} className="inline-flex min-h-11 items-center text-sm underline">
            Vaste kosten beheren
          </Link>
        </details>
      )}
    </section>
  );
}
