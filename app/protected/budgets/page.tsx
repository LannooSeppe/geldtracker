import Link from "next/link";
import { Suspense } from "react";
import { saveMonthlyTarget } from "../actions/monthly-target";
import { requireUser } from "../actions/require-user";
import {
  defaultSavingsGoalCents,
  getMonthlyTargets,
  getSummaryPeriod,
} from "../monthly-targets";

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
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <h1 className="text-3xl font-bold">Budgetten en spaardoel</h1>
      <Suspense fallback={<p>Budgetten laden.</p>}>
        <BudgetForms {...props} />
      </Suspense>
    </main>
  );
}

async function BudgetForms({ searchParams }: BudgetsPageProps) {
  const [{ month: requestedMonth, status, category: requestedCategory }, { supabase, user }] =
    await Promise.all([searchParams, requireUser()]);
  const { month } = getSummaryPeriod(requestedMonth);
  const { categoryBudgets, savingsGoalCents, targetsError } =
    await getMonthlyTargets(supabase, user.id, month);
  const category = typeof requestedCategory === "string" ? requestedCategory : "";
  const existingBudget = categoryBudgets.get(category);

  return (
    <>
      <Link href={"/protected?month=" + month + "#maandoverzicht"} className="text-sm underline">
        Terug naar maandoverzicht
      </Link>
      <h2 className="text-xl font-semibold">{monthLabel.format(new Date(month + "-01T00:00:00Z"))}</h2>

      {status === "saved" && <p role="status">Opgeslagen.</p>}
      {status === "invalid" && <p role="alert">Vul een categorie en een positief bedrag in, zoals 100,00.</p>}
      {status === "failed" && <p role="alert">De wijziging kon niet worden opgeslagen.</p>}

      {targetsError ? (
        <p role="alert">Je budgetten en spaardoel konden niet worden geladen.</p>
      ) : (
        <>
          <form action={saveMonthlyTarget} className="space-y-3 rounded-lg border p-4">
            <h3 className="font-semibold">Spaardoel</h3>
            <p className="text-sm text-muted-foreground">
              Het maandoverzicht telt netto overschrijvingen naar je spaarrekeningen.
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
                  Terug naar €500
                </button>
              )}
            </div>
          </form>

          <section className="space-y-3 rounded-lg border p-4">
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
              <label className="block text-sm">
                Categorie
                <input name="category" defaultValue={category} required className={fieldClass} />
              </label>
              <label className="block text-sm">
                Budget in euro
                <input name="amount" inputMode="decimal" defaultValue={existingBudget === undefined ? undefined : formatCents(existingBudget)} required className={fieldClass} />
              </label>
              <button name="intent" value="save" className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
                Budget opslaan
              </button>
            </form>
          </section>
        </>
      )}
    </>
  );
}
