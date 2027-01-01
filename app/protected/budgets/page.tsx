import { CalendarDays } from "lucide-react";
import { Suspense } from "react";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { LabelBudgets } from "@/features/budgets/label-budgets";
import { SavingsGoal } from "@/features/budgets/savings-goal";
import { getMonthData } from "@/features/month/month-data";

type Props = { searchParams: Promise<{ month?: string; status?: string; category?: string }> };

const title = "Budgetten en spaardoel";
const problems = new Map([
  ["invalid", "Kies een label en vul een bedrag boven 0 in, zoals 100,00."],
  ["failed", "De wijziging kon niet worden opgeslagen. Probeer opnieuw."],
]);
const monthLabel = new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" });

export default function BudgetsPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4 sm:p-6">
      <Suspense fallback={
        <>
          <PageHeading title={title} backHref="/protected/month" backLabel="Terug naar maandoverzicht" />
          <PageLoader label="Budgetten en spaardoel laden" />
        </>
      }>
        <Budgets {...props} />
      </Suspense>
    </main>
  );
}

async function Budgets({ searchParams }: Props) {
  const { month: requestedMonth, status = "", category } = await searchParams;
  const data = await getMonthData(requestedMonth);
  const { month } = data;
  function spent(label: string) {
    const amounts = data.expenseCategories.get(label);
    return (amounts?.bookedCents ?? 0) + (amounts?.receiptCents ?? 0);
  }

  return (
    <>
      <PageHeading title={title} backHref={"/protected/month?month=" + month} backLabel="Terug naar maandoverzicht" />
      <p className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold first-letter:uppercase">
        <CalendarDays aria-hidden size={16} className="text-primary" />
        {monthLabel.format(new Date(month + "-01T00:00:00Z"))}
      </p>

      {problems.has(status) && <p role="alert" className="rounded-xl border border-destructive/60 bg-card p-3 text-sm">{problems.get(status)}</p>}
      {data.hasError && <p role="alert" className="text-sm">Je uitgaven van deze maand konden niet worden geladen. Je kunt je budgetten wel aanpassen.</p>}
      {data.targetsError ? (
        <p role="alert">Je budgetten en spaardoel konden niet worden geladen.</p>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <SavingsGoal month={month} goal={data.savingsGoalCents} paused={data.savingsPaused}
            saved={data.hasError || !data.hasSavingsAccount ? null : data.savings} isCurrentMonth={month === data.currentMonth} />
          <LabelBudgets month={month} budgets={data.categoryBudgets} spent={data.hasError ? null : spent}
            labels={data.savedLabels} requested={typeof category === "string" ? category : ""} />
        </div>
      )}
    </>
  );
}
