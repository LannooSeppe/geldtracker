import { PageHeading } from "../page-heading";
import { Suspense } from "react";
import { PageLoader } from "../page-loader";
import { bookRecurringExpense, saveRecurringExpense, setRecurringExpenseActive } from "../actions/recurring-expense";
import { requireUser } from "../actions/require-user";
import { brusselsDate } from "../monthly-calendar";
import { nextRecurringDate, recurringPaymentDate, syncRecurringExpenses, type RecurringExpense } from "../recurring-expenses";
import { getSavedLabels } from "../saved-labels";
import { LabelField } from "../label-field";
import { CalendarField } from "../calendar-field";

type RecurringExpensesPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const fieldClass = "mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border bg-background px-3";
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const dateLabel = new Intl.DateTimeFormat("nl-BE", { timeZone: "UTC", dateStyle: "long" });

export default function RecurringExpensesPage(props: RecurringExpensesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Vaste kosten" backHref="/protected#maandoverzicht" backLabel="Terug naar maandoverzicht" />
      <Suspense fallback={<PageLoader label="Vaste kosten laden" />}>
        <RecurringExpenses {...props} />
      </Suspense>
    </main>
  );
}

function ExpenseForm({ today, expense }: {
  today: string;
  expense?: RecurringExpense;
}) {
  const firstDate = expense ? recurringPaymentDate(expense.starts_on.slice(0, 7), expense.due_day) : today;
  return (
    <form action={saveRecurringExpense} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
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
      <label className="block min-w-0 text-sm">
        Eerste betaaldatum
        <CalendarField key={firstDate} name="first_date" type="date" min="0001-01-01" max="9999-12-31"
          defaultValue={firstDate} required />
        <span className="mt-1 block text-muted-foreground">Herhaalt elke maand op die dag, of op de laatste dag van een kortere maand.</span>
      </label>
      <button type="submit" className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm text-primary-foreground sm:w-auto">
        {expense ? "Wijzigingen opslaan" : "Vaste kost toevoegen"}
      </button>
    </form>
  );
}

async function RecurringExpenses({ searchParams }: RecurringExpensesPageProps) {
  const [{ status }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const syncOk = await syncRecurringExpenses(supabase);
  const today = brusselsDate();
  const currentMonth = today.slice(0, 7);
  const monthStart = currentMonth + "-01";
  const [{ data, error }, { data: accounts }, { data: bookings }, labels] = await Promise.all([
    supabase.from("recurring_expenses")
      .select("id, description, amount_cents, due_day, starts_on, active, auto_booked_through")
      .eq("user_id", user.id)
      .order("description"),
    supabase.from("accounts").select("id, name, type").eq("user_id", user.id).is("archived_at", null).order("name"),
    supabase.from("transactions").select("recurring_expense_id")
      .eq("user_id", user.id)
      .eq("recurring_expense_month", monthStart),
    getSavedLabels(supabase, user.id),
  ]);

  if (error || !data) return <p role="alert">Je vaste kosten konden niet worden geladen.</p>;

  const bookedIds = new Set(bookings?.map((booking) => booking.recurring_expense_id));
  const expenses = data.map((expense: RecurringExpense) => ({
    ...expense,
    nextDate: expense.active ? nextRecurringDate(expense, today) : null,
    dueThisMonth: expense.active && expense.starts_on <= monthStart
      ? recurringPaymentDate(currentMonth, expense.due_day)
      : null,
  })).sort((a, b) => (a.nextDate ?? "9999-99").localeCompare(b.nextDate ?? "9999-99"));

  const monthlyTotal = expenses.reduce((sum, expense) =>
    expense.active && expense.starts_on.slice(0, 7) <= currentMonth
      ? sum + expense.amount_cents
      : sum,
  0);

  return (
    <>
      {status === "invalid" && <p role="alert">Controleer de omschrijving, het bedrag en de betaaldatum.</p>}
      {status === "failed" && <p role="alert">De vaste kost kon niet worden opgeslagen.</p>}
      {status === "already-booked" && <p role="status">Deze vaste kost is deze maand al geboekt.</p>}
      {status === "booking-invalid" && <p role="alert">Kies een rekening, een label en een betaaldatum van deze maand.</p>}
      {status === "booking-failed" && <p role="alert">De uitgave kon niet worden geboekt.</p>}

      <section className="space-y-2" aria-labelledby="vaste-kosten-overzicht">
        <h2 id="vaste-kosten-overzicht" className="text-xl font-semibold">Geplande betalingen</h2>
        <p className="text-sm">Deze maand gepland: <strong>{euro.format(monthlyTotal / 100)}</strong></p>
        <p className="text-sm text-muted-foreground">Vanaf de betaaldatum wordt de uitgave bij je volgende bezoek op je eerste actieve zichtrekening geboekt.</p>
        {!syncOk && <p role="alert" className="text-sm">Automatisch boeken is tijdelijk niet gelukt.</p>}
        {(!accounts || !bookings || !labels) && <p role="alert">Boeken is momenteel niet beschikbaar.</p>}
        {accounts?.length === 0 && <p className="text-sm">Voeg eerst een rekening toe om te boeken.</p>}
        {labels?.length === 0 && <p className="text-sm">Voeg eerst een label toe om te boeken.</p>}
        {expenses.length === 0 && <p>Je hebt nog geen vaste kosten toegevoegd.</p>}
        <ul className="space-y-3">
          {expenses.map((expense) => (
            <li key={expense.id} className="space-y-2 rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{expense.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {expense.dueThisMonth || expense.nextDate ? (
                      <time dateTime={expense.dueThisMonth ?? expense.nextDate ?? undefined}>
                        Gepland op {dateLabel.format(new Date((expense.dueThisMonth ?? expense.nextDate) + "T00:00:00Z"))}
                      </time>
                    ) : "Gepauzeerd"}
                  </p>
                </div>
                <span className="shrink-0 tabular-nums">{euro.format(expense.amount_cents / 100)}</span>
              </div>
              {bookedIds.has(expense.id) ? (
                <p className="text-sm font-medium">Deze maand geboekt</p>
              ) : expense.dueThisMonth && expense.auto_booked_through >= monthStart ? (
                <p className="text-sm font-medium">Deze maand afgehandeld</p>
              ) : expense.dueThisMonth && bookings && accounts && accounts.length > 0 && labels && labels.length > 0 && (
                <details className="rounded-xl border p-3">
                  <summary className="cursor-pointer text-sm font-medium">Boeken voor deze maand</summary>
                  <form action={bookRecurringExpense.bind(null, expense.id, currentMonth)} className="mt-3 space-y-3">
                    <label className="block min-w-0 text-sm">
                      Rekening
                      <select name="account_id" className={fieldClass} defaultValue={accounts.find((account) => account.type === "checking")?.id} required>
                        {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                      </select>
                    </label>
                    <LabelField name="category" labels={labels} />
                    <label className="block min-w-0 text-sm">
                      Betaaldatum
                      <CalendarField name="date" type="date" min={monthStart} max={today}
                        defaultValue={expense.dueThisMonth < today ? expense.dueThisMonth : today}
                        required />
                    </label>
                    <button type="submit" className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm text-primary-foreground sm:w-auto">
                      Uitgave boeken
                    </button>
                  </form>
                </details>
              )}
              <details className="space-y-2">
                <summary className="cursor-pointer text-sm underline">Bewerken</summary>
                <ExpenseForm today={today} expense={expense} />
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
        <ExpenseForm today={today} />
      </section>
    </>
  );
}
