import { euro } from "@/lib/format";
import { accountCaption } from "@/features/accounts/account-caption";
import { AccountPicker } from "@/features/accounts/account-picker";
import { CalendarDays, Check, ChevronDown, Pause, Pencil, Play } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { bookRecurringExpense, saveRecurringExpense, setRecurringExpenseActive } from "@/features/recurring-expenses/actions";
import { requireUser } from "@/lib/supabase/require-user";
import { brusselsDate, lastDayOfMonth } from "@/lib/monthly-calendar";
import { defaultRecurringExpenseCategory, nextRecurringDate, syncRecurringExpenses, type RecurringExpense } from "@/features/recurring-expenses/recurring-expenses";
import { paymentDates, periods, recurringPaymentDate } from "@/features/recurring-expenses/schedule";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { LabelField } from "@/features/labels/label-field";
import { LabelBadge } from "@/features/labels/label-badge";
import { plainLabels, type SavedLabel } from "@/features/labels/label-style";
import { CalendarField } from "@/components/calendar-field";

type RecurringExpensesPageProps = {
  searchParams: Promise<{ status?: string }>;
};

const fieldClass = "mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border bg-background px-3";
const dateLabel = new Intl.DateTimeFormat("nl-BE", { timeZone: "UTC", dateStyle: "long" });
const cardActionClass = "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function RecurringExpensesPage(props: RecurringExpensesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5 lg:max-w-6xl lg:space-y-6 lg:px-8">
      <PageHeading title="Vaste kosten" backHref="/protected/month" backLabel="Terug naar maandoverzicht" />
      <Suspense fallback={<PageLoader label="Vaste kosten laden" />}>
        <RecurringExpenses {...props} />
      </Suspense>
    </main>
  );
}

function ExpenseForm({ today, expense, labels }: {
  today: string;
  expense?: RecurringExpense;
  labels: SavedLabel[];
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
        Bedrag per keer in euro
        <input
          name="amount"
          inputMode="decimal"
          defaultValue={expense ? (expense.amount_cents / 100).toFixed(2).replace(".", ",") : undefined}
          required
          className={fieldClass}
        />
      </label>
      <label className="block text-sm">
        Hoe vaak betaal je dit?
        <select name="period" defaultValue={expense?.period ?? "month"} className={fieldClass}>
          {periods.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="block min-w-0 text-sm">
        Eerste betaaldatum
        <CalendarField key={firstDate} name="first_date" type="date" min="0001-01-01" max="9999-12-31"
          defaultValue={firstDate} required />
        <span className="mt-1 block text-muted-foreground">Herhaalt vanaf deze dag. In een kortere maand telt de laatste dag.</span>
      </label>
      <LabelField name="category" labels={labels} defaultValue={expense?.category ?? defaultRecurringExpenseCategory} />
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
  const monthEnd = lastDayOfMonth(currentMonth);
  const [{ data, error }, { data: accounts }, { data: bookings }, labels] = await Promise.all([
    supabase.from("recurring_expenses")
      .select("id, description, category, amount_cents, due_day, starts_on, period, active, auto_booked_through")
      .eq("user_id", user.id)
      .order("description"),
    supabase.from("accounts").select("id, name, type").eq("user_id", user.id).is("archived_at", null).order("created_at").order("id"),
    supabase.from("transactions").select("recurring_expense_id")
      .eq("user_id", user.id)
      .eq("recurring_expense_month", monthStart),
    getSavedLabels(supabase, user.id),
  ]);

  if (error || !data) return <p role="alert">Je vaste kosten konden niet worden geladen.</p>;

  const automaticAccount = accounts?.find((account) => account.type === "checking");
  const availableLabels = labels ?? [];
  const expenseLabels = availableLabels.some((label) => label.name === defaultRecurringExpenseCategory)
    ? availableLabels
    : [...availableLabels, ...plainLabels([defaultRecurringExpenseCategory])];
  const labelsByName = new Map(expenseLabels.map((label) => [label.name, label]));
  const bookedIds = new Set(bookings?.map((booking) => booking.recurring_expense_id));
  const expenses = data.map((expense: RecurringExpense) => ({
    ...expense,
    nextDate: expense.active ? nextRecurringDate(expense, today) : null,
    // Weekly costs are booked on the day itself, so they have no separate step for this month.
    dueThisMonth: expense.active && expense.period !== "week"
      ? paymentDates(expense, monthStart, monthEnd)[0] ?? null
      : null,
  })).sort((a, b) => (a.nextDate ?? "9999-99").localeCompare(b.nextDate ?? "9999-99"));

  const monthlyTotal = expenses.reduce((sum, expense) =>
    expense.active ? sum + expense.amount_cents * paymentDates(expense, monthStart, monthEnd).length : sum,
  0);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,2fr)_minmax(0,3fr)] lg:gap-8">
      {status === "invalid" && <p role="alert" className="lg:col-span-2">Controleer de omschrijving, het bedrag, de betaaldatum en het label.</p>}
      {status === "failed" && <p role="alert" className="lg:col-span-2">De vaste kost kon niet worden opgeslagen.</p>}
      {status === "already-booked" && <p role="status" className="lg:col-span-2">Deze vaste kost is deze maand al geboekt.</p>}
      {status === "booking-invalid" && <p role="alert" className="lg:col-span-2">Kies een rekening, een label en een betaaldatum van deze maand.</p>}
      {status === "booking-failed" && <p role="alert" className="lg:col-span-2">De uitgave kon niet worden geboekt.</p>}

      <section className="min-w-0 space-y-3" aria-labelledby="nieuwe-vaste-kost">
        <h2 id="nieuwe-vaste-kost" className="text-xl font-semibold">Nieuwe vaste kost</h2>
        <ExpenseForm today={today} labels={expenseLabels} />
      </section>

      <section className="flex min-w-0 flex-col gap-3 lg:max-h-[max(18rem,calc(100dvh-10rem))]" aria-labelledby="vaste-kosten-overzicht">
        <div className="shrink-0 space-y-2">
          <h2 id="vaste-kosten-overzicht" className="text-xl font-semibold">Geplande betalingen</h2>
          <p className="text-sm">Deze maand gepland: <strong>{euro.format(monthlyTotal / 100)}</strong></p>
          {accounts && (
            <p className="break-words text-sm text-muted-foreground">
              {automaticAccount
                ? <>Automatische boekingen gaan vanaf de betaaldatum naar <strong>{accountCaption(automaticAccount, accounts)}</strong>.</>
                : "Voeg een zichtrekening toe voor automatische boekingen."}
            </p>
          )}
          {!syncOk && <p role="alert" className="text-sm">Automatisch boeken is tijdelijk niet gelukt.</p>}
          {(!accounts || !bookings) && <p role="alert">Boeken is momenteel niet beschikbaar.</p>}
          {accounts?.length === 0 && <p className="text-sm">Voeg eerst een rekening toe om te boeken.</p>}
          {labels === null && <p role="alert" className="text-sm">Je persoonlijke labels konden niet worden geladen.</p>}
          {expenses.length === 0 && <p>Je hebt nog geen vaste kosten toegevoegd.</p>}
        </div>
        <ul
          aria-labelledby="vaste-kosten-overzicht"
          tabIndex={expenses.length > 0 ? 0 : undefined}
          className="min-h-0 space-y-3 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:overflow-y-auto lg:overscroll-y-contain lg:[scrollbar-gutter:stable]"
        >
          {expenses.map((expense) => {
            const scheduledDate = expense.dueThisMonth ?? expense.nextDate;
            const booked = bookedIds.has(expense.id);
            const settled = expense.dueThisMonth && expense.auto_booked_through >= monthStart;
            const toggleLabel = expense.active ? "Pauzeren" : "Hervatten";
            return (
              <li key={expense.id} className={`relative min-w-0 rounded-2xl border p-4 shadow-sm motion-safe:transition-colors ${
                expense.active
                  ? "bg-card hover:border-primary"
                  : "border-neutral-300 bg-neutral-100 text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              }`}>
                <div className="min-h-11 min-w-0 pr-24">
                  <h3 className="break-words font-semibold">{expense.description}</h3>
                  <p className={`text-xl font-semibold tabular-nums ${expense.active ? "text-primary" : ""}`}>
                    {euro.format(expense.amount_cents / 100)}{" "}
                    <span className="text-sm font-normal text-muted-foreground">{periods.find(({ value }) => value === expense.period)?.short}</span>
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LabelBadge label={labelsByName.get(expense.category) ?? plainLabels([expense.category])[0]} />
                  {!expense.active && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-medium dark:bg-neutral-800">
                      <Pause aria-hidden="true" size={12} /> Gepauzeerd
                    </span>
                  )}
                </div>
                {scheduledDate && (
                  <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays aria-hidden="true" size={16} className="shrink-0" />
                    <time dateTime={scheduledDate}>
                      Gepland op {dateLabel.format(new Date(scheduledDate + "T00:00:00Z"))}
                    </time>
                  </div>
                )}
                {booked || settled ? (
                  <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                    <Check aria-hidden="true" size={16} className={expense.active ? "text-emerald-600 dark:text-emerald-400" : ""} />
                    {booked ? "Deze maand geboekt" : "Deze maand afgehandeld"}
                  </p>
                ) : expense.dueThisMonth && bookings && accounts && accounts.length > 0 && (
                  <details className="animated-disclosure group mt-3 rounded-xl border bg-background p-3">
                    <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
                      Boeken voor deze maand
                      <ChevronDown aria-hidden="true" size={16} className="shrink-0 group-open:rotate-180 motion-safe:transition-transform" />
                    </summary>
                    <form action={bookRecurringExpense.bind(null, expense.id, currentMonth)} className="mt-3 space-y-3">
                      <AccountPicker accounts={accounts} />
                      <LabelField name="category" labels={expenseLabels} defaultValue={expense.category} />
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
                <details className="animated-disclosure group">
                  <summary
                    title="Bewerken"
                    aria-label={`Bewerk ${expense.description}`}
                    className={`${cardActionClass} absolute right-[4.25rem] top-4 list-none bg-background text-foreground hover:bg-accent group-open:border-primary [&::-webkit-details-marker]:hidden`}
                  >
                    <Pencil aria-hidden="true" size={17} />
                  </summary>
                  <div className="pt-3">
                    <ExpenseForm today={today} expense={expense} labels={expenseLabels} />
                  </div>
                </details>
                <form className="absolute right-4 top-4" action={setRecurringExpenseActive.bind(null, expense.id, !expense.active)}>
                  <button
                    type="submit"
                    title={toggleLabel}
                    aria-label={`${expense.description} ${toggleLabel.toLowerCase()}`}
                    className={`${cardActionClass} ${
                      expense.active ? "bg-background text-foreground hover:bg-accent" : "border-primary bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {expense.active ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
