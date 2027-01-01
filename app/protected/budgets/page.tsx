import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { Suspense } from "react";
import Link from "next/link";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { LabelField } from "@/features/labels/label-field";
import { plainLabels } from "@/features/labels/label-style";
import { saveMonthlyTarget } from "@/features/budgets/actions";
import { requireUser } from "@/lib/supabase/require-user";
import {
  defaultSavingsGoalCents,
  getMonthlyTargets,
  getSummaryPeriod,
} from "@/features/budgets/monthly-targets";

type BudgetsPageProps = {
  searchParams: Promise<{ month?: string; status?: string; category?: string }>;
};

const fieldClass = "mt-1 block w-full rounded border bg-background p-2";
const monthLabel = new Intl.DateTimeFormat("nl-BE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatCents(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export default function BudgetsPage(props: BudgetsPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-5">
      <Suspense fallback={
        <>
          <PageHeading title="Budgetten en spaardoel" backHref="/protected/month" backLabel="Terug naar maandoverzicht" />
          <PageLoader label="Budgetten en spaardoel laden" />
        </>
      }>
        <BudgetForms {...props} />
      </Suspense>
    </main>
  );
}

async function BudgetForms({ searchParams }: BudgetsPageProps) {
  const [{ month: requestedMonth, status, category: requestedCategory }, { supabase, user }] =
    await Promise.all([searchParams, requireUser()]);
  const { month, currentMonth } = getSummaryPeriod(requestedMonth);
  const [{ categoryBudgets, savingsGoalCents, savingsPaused, targetsError }, savedLabels] = await Promise.all([
    getMonthlyTargets(supabase, user.id, month), getSavedLabels(supabase, user.id),
  ]);
  const category = typeof requestedCategory === "string" ? requestedCategory : "";
  const existingBudget = categoryBudgets.get(category);

  return (
    <>
      <PageHeading title="Budgetten en spaardoel" backHref={"/protected/month?month=" + month} backLabel="Terug naar maandoverzicht" />
      <h2 className="text-xl font-semibold">{monthLabel.format(new Date(month + "-01T00:00:00Z"))}</h2>

      {status === "invalid" && <p role="alert">Vul een categorie en een positief bedrag in, zoals 100,00.</p>}
      {status === "failed" && <p role="alert">De wijziging kon niet worden opgeslagen.</p>}
      {status === "savings-paused" && <p role="status">Je spaardoel is voor deze maand gepauzeerd.</p>}
      {status === "savings-resumed" && <p role="status">Je spaardoel is weer actief.</p>}

      {targetsError ? (
        <p role="alert">Je budgetten en spaardoel konden niet worden geladen.</p>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <form action={saveMonthlyTarget} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
            <h3 className="font-semibold">Spaardoel</h3>
            <p className="text-sm text-muted-foreground">
              {savingsPaused ? "Je spaardoel is gepauzeerd voor deze maand." : "Het maandoverzicht telt netto overschrijvingen naar je spaarrekeningen."}
            </p>
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="target" value="savings" />
            <label className="block text-sm">
              Doel in euro
              <input name="amount" inputMode="decimal" defaultValue={formatCents(savingsGoalCents)} required className={fieldClass} />
            </label>
            <div className="flex flex-wrap gap-3">
              <button name="intent" value="save" className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
                Spaardoel opslaan
              </button>
              {savingsGoalCents !== defaultSavingsGoalCents && (
                <button name="intent" value="remove" formNoValidate className="rounded border px-3 py-2 text-sm">
                  Terug naar ?500
                </button>
              )}
              {month === currentMonth && (
                <button name="intent" value={savingsPaused ? "resume" : "pause"} formNoValidate className="rounded border px-3 py-2 text-sm">
                  {savingsPaused ? "Spaardoel hervatten" : "Spaardoel deze maand pauzeren"}
                </button>
              )}
            </div>
          </form>

          <section className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
            <h3 className="font-semibold">Categoriebudgetten</h3>
            {Array.from(categoryBudgets, ([label, amount]) => (
              <form action={saveMonthlyTarget} key={label} className="space-y-2 border-b pb-3">
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="target" value="category" />
                <input type="hidden" name="category" value={label} />
                <label className="block text-sm">
                  {label}
                  <input name="amount" inputMode="decimal" defaultValue={formatCents(amount)} required className={fieldClass} />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button name="intent" value="save" className="rounded border px-3 py-2 text-sm">Opslaan</button>
                  <button name="intent" value="remove" formNoValidate className="rounded border px-3 py-2 text-sm">Budget verwijderen</button>
                </div>
              </form>
            ))}

            <form action={saveMonthlyTarget} className="space-y-2">
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="target" value="category" />
              <LabelField name="category" labels={savedLabels ?? plainLabels([...categoryBudgets.keys()])} defaultValue={category} />
              <Link href="/protected/categories" className="inline-block text-xs underline">Labels beheren</Link>
              <label className="block text-sm">
                Budget in euro
                <input name="amount" inputMode="decimal" defaultValue={existingBudget === undefined ? undefined : formatCents(existingBudget)} required className={fieldClass} />
              </label>
              <button name="intent" value="save" className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
                Budget opslaan
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
