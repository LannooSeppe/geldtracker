import { ChartColumn } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { getMonthData } from "@/features/month/month-data";
import { MonthSummary } from "@/features/month/month-summary";
import { PageLoader } from "@/components/page-loader";
import { SpendingChartCard } from "@/features/month/spending-chart";
import { FixedCosts } from "@/features/month/fixed-costs";
import { PayPeriod } from "@/features/month/pay-period";

type Props = { searchParams: Promise<{ month?: string; compare?: string; status?: string }> };

export default function MonthPage(props: Props) {
  return (
    <main id="maandoverzicht" className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:space-y-6 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Inzichten</h1>
        <Link href="/protected/year" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-accent">
          <ChartColumn aria-hidden="true" size={17} className="text-primary" /> Jaaroverzicht
        </Link>
      </header>
      <Suspense fallback={<PageLoader label="Maand laden" />}>
        <MonthContent {...props} />
      </Suspense>
      <Suspense fallback={<PageLoader label="Loonperiode laden" />}>
        <PayPeriod />
      </Suspense>
    </main>
  );
}

async function MonthContent({ searchParams }: Props) {
  const { month, compare, status } = await searchParams;
  const data = await getMonthData(month, compare);
  return (
    <>
      {(status === "period-invalid" || status === "period-failed") && <p role="alert">Je loonperiode kon niet worden opgeslagen. Controleer je invoer.</p>}
      {!data.recurringSyncOk && <p role="alert">Automatisch boeken is tijdelijk niet gelukt.</p>}
      {data.comparisonError && <p role="alert">De vergelijkingsmaand kon niet worden geladen.</p>}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <MonthSummary {...data} savingsGoal={data.savingsGoalCents} />
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6">
          <SpendingChartCard month={data.month} currentMonth={data.currentMonth} categories={data.expenseCategories}
            comparison={data.previous} hasError={data.hasError} savedLabels={data.savedLabels} />
          <FixedCosts {...data} />
        </div>
      </div>
    </>
  );
}
