import Link from "next/link";
import { Suspense } from "react";
import { saveRecurringExpense, setRecurringExpenseActive } from "../actions/recurring-expense";
import { requireUser } from "../actions/require-user";
import { brusselsDate } from "../monthly-calendar";
import { nextRecurringDate, type RecurringExpense } from "../recurring-expenses";

type RecurringExpensesPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const fieldClass = "mt-1 block w-full rounded border bg-background p-2";
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const dateLabel = new Intl.DateTimeFormat("nl-BE", { timeZone: "UTC", dateStyle: "long" });

export default function RecurringExpensesPage(props: RecurringExpensesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <Link href="/protected#maandoverzicht" className="text-sm underline">
        Terug naar maandoverzicht
      </Link>
      <h1 className="text-3xl font-bold">Vaste kosten</h1>
      <Suspense fallback={<p>Vaste kosten laden.</p>}>
        <RecurringExpenses {...props} />
      </Suspense>
    </main>
  );
}

function ExpenseForm({ currentMonth, expense }: {
  currentMonth: string;
  expense?: RecurringExpense;
}) {
  return (
    <form action={saveRecurringExpense} className="space-y-3 rounded-lg border p-4">
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <label className="block text-sm">
        Omschrijving
        <input name="description" defaultValue={expense?.description} maxLength={200} required className={fieldClass} />
      </label>
      <label className="block text-sm">
        Bedrag per maand in euro
        <input
          name="amount"
          inputMode="decimal"
          defaultValue={expense ? (expense.amount_cents / 100).toFixed(2).replace(".", ",") : undefined}
          required
          className={fieldClass}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Eerste maand
          <input
            name="start_month"
            type="month"
            min="0001-01"
            max="9999-12"
            defaultValue={expense?.starts_on.slice(0, 7) ?? currentMonth}
            required
            className={fieldClass}
          />
        </label>
        <label className="block text-sm">
          Betaaldag van de maand
          <input name="due_day" type="number" min={1} max={31} defaultValue={expense?.due_day ?? 1} required className={fieldClass} />
        </label>
      </div>
      <button type="submit" className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
        {expense ? "Wijzigingen opslaan" : "Vaste kost toevoegen"}
      </button>
    </form>
  );
}

async function RecurringExpenses({ searchParams }: RecurringExpensesPageProps) {
  const [{ status }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const { data, error } = await supabase
    .from("recurring_expenses")
    .select("id, description, amount_cents, due_day, starts_on, active")
    .eq("user_id", user.id)
    .order("description");

  if (error || !data) return <p role="alert">Je vaste kosten konden niet worden geladen.</p>;

  const today = brusselsDate();
  const currentMonth = today.slice(0, 7);
  const expenses = data.map((expense: RecurringExpense) => ({
    ...expense,
    nextDate: expense.active ? nextRecurringDate(expense, today) : null,
  })).sort((a, b) => (a.nextDate ?? "9999-99").localeCompare(b.nextDate ?? "9999-99"));

  const monthlyTotal = expenses.reduce((sum, expense) =>
    expense.active && expense.starts_on.slice(0, 7) <= currentMonth
      ? sum + expense.amount_cents
      : sum,
  0);

  return (
    <>
      {status === "saved" && <p role="status">Vaste kost opgeslagen.</p>}
      {status === "invalid" && <p role="alert">Controleer de omschrijving, het bedrag en de betaaldatum.</p>}
      {status === "failed" && <p role="alert">De vaste kost kon niet worden opgeslagen.</p>}

      <section className="space-y-2" aria-labelledby="vaste-kosten-overzicht">
        <h2 id="vaste-kosten-overzicht" className="text-xl font-semibold">Geplande betalingen</h2>
        <p className="text-sm">Deze maand gepland: <strong>{euro.format(monthlyTotal / 100)}</strong></p>
        <p className="text-sm text-muted-foreground">Boek de betaling bij je transacties zodra ze betaald is.</p>
        {expenses.length === 0 && <p>Je hebt nog geen vaste kosten toegevoegd.</p>}
        <ul className="space-y-3">
          {expenses.map((expense) => (
            <li key={expense.id} className="space-y-2 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{expense.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {expense.nextDate ? (
                      <time dateTime={expense.nextDate}>
                        Volgende datum: {dateLabel.format(new Date(expense.nextDate + "T00:00:00Z"))}
                      </time>
                    ) : "Gepauzeerd"}
                  </p>
                </div>
                <span className="shrink-0 tabular-nums">{euro.format(expense.amount_cents / 100)}</span>
              </div>
              <details className="space-y-2">
                <summary className="cursor-pointer text-sm underline">Bewerken</summary>
                <ExpenseForm currentMonth={currentMonth} expense={expense} />
              </details>
              <form action={setRecurringExpenseActive.bind(null, expense.id, !expense.active)}>
                <button type="submit" className="text-sm underline">
                  {expense.active ? "Pauzeren" : "Hervatten"}
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Nieuwe vaste kost</h2>
        <ExpenseForm currentMonth={currentMonth} />
      </section>
    </>
  );
}
