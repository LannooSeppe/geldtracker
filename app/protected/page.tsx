import { ArrowLeftRight, ChevronDown, Landmark, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PageLoader } from "./page-loader";
import { parseTransactionFilters } from "./transaction-history";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import { AvailableBudget } from "./available-budget";
import { getDashboardData } from "./dashboard-data";
import { MonthSummary } from "./month-summary";
import { SpendingChartCard } from "./spending-chart";
import { RecentTransactions } from "./recent-transactions";
import { RepaymentsCard } from "./repayments-card";
import { TransactionForm } from "./transaction-form";
import { plainLabels } from "./label-style";
import { parseTransactionHistoryOptions } from "./transaction-history-options";
import { TransferForm } from "./transfer-form";

type ProtectedPageProps = {
  searchParams: Promise<{
    status?: string;
    repaymentView?: string;
    account?: string | string[];
    type?: string | string[];
    page?: string | string[];
    from?: string | string[];
    to?: string | string[];
    q?: string | string[];
    category?: string | string[];
    receiptCategory?: string | string[];
    sort?: string | string[];
    size?: string | string[];
    month?: string | string[];
    compare?: string | string[];
  }>;
};

export default function ProtectedPage({ searchParams }: ProtectedPageProps) {
  return (
    <Suspense fallback={<PageLoader label="Rekeningen laden" />}>
      <AccountsDashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountsDashboard({ searchParams }: ProtectedPageProps) {
  const params = await searchParams;
  const { status, repaymentView, page, sort, size, month: requestedMonth, compare, ...historyFilters } = params;
  const historyParams = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...historyFilters, page, sort, size })) {
    if (typeof value === "string" && value) historyParams.set(name, value);
  }
  const historyOptions = parseTransactionHistoryOptions(sort, size);
  const requestedPage = typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1;
  const {
    accounts,
    error,
    recentTransactions,
    historyError,
    transactionFilters,
    dateRangeError,
    transactionPage,
    hasNextTransactionPage,
    matchingTransactionCount,
    accountNames,
    changes,
    monthlyIncome,
    monthlyExpenses,
    monthlyExpenseCategories,
    previous,
    savedLabels,
    transactionCategories,
    receiptCategories,
    currentMonth,
    today,
    month,
    monthlySavings,
    savingsGoalCents,
    savingsPaused,
    categoryBudgets,
    targetsError,
    savingsAccountIds,
    balanceError,
    availableBudget,
    repayments,
    reservations,
    nextMonth,
  } = await getDashboardData(
    parseTransactionFilters(params),
    requestedPage,
    historyOptions,
    typeof requestedMonth === "string" ? requestedMonth : undefined,
    typeof compare === "string" ? compare : undefined,
  );

  return (
    <main className="mx-auto grid w-full max-w-[100rem] grid-cols-1 items-start gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:py-8 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,23rem)]">
      <section
        aria-labelledby="accounts-heading"
        className="dashboard-reveal rounded-3xl border border-rose-100 bg-gradient-to-br from-rose-50 via-red-50 to-orange-100 p-4 dark:border-rose-900/80 dark:from-rose-950 dark:via-background dark:to-red-950 sm:p-6 xl:col-start-1 xl:row-start-1"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
          <h1 id="accounts-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">Mijn rekeningen</h1>
          <Link href="/protected/accounts" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border bg-card px-3 text-sm font-medium hover:bg-accent">
            Rekeningen beheren
          </Link>
        </div>
        {accounts?.some((account) => account.type === "checking") && <AvailableBudget {...availableBudget} />}
        <AccountList
          accounts={accounts}
          changes={changes}
          hasError={Boolean(error)}
          balanceError={balanceError}
        />
      </section>

      <div className="dashboard-reveal-group grid items-start gap-3 [--dashboard-reveal-delay:130ms] md:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] xl:col-start-1 xl:row-start-2">
        {accounts && accounts.length > 0 && (
          <DashboardAction
            label="Transactie toevoegen"
            icon={<Plus aria-hidden="true" className="h-5 w-5" />}
            open={Boolean(status && (status.startsWith("receipt-") || ["transaction-invalid", "transaction-failed"].includes(status)))}
          >
            <TransactionForm accounts={accounts} categories={savedLabels ?? plainLabels(transactionCategories)} status={status} defaultDate={today} />
          </DashboardAction>
        )}
        {accounts && accounts.length >= 2 && (
          <DashboardAction
            label="Geld overzetten"
            icon={<ArrowLeftRight aria-hidden="true" className="h-5 w-5" />}
            open={["transfer-invalid", "transfer-failed"].includes(status ?? "")}
          >
            <TransferForm accounts={accounts} status={status} />
          </DashboardAction>
        )}
        <DashboardAction
          label="Rekening toevoegen"
          icon={<Landmark aria-hidden="true" className="h-5 w-5" />}
          open={accounts?.length === 0 || ["invalid", "failed"].includes(status ?? "")}
        >
          <AccountForm status={status} />
        </DashboardAction>
      </div>

      <div className="dashboard-reveal-group min-w-0 space-y-4 [--dashboard-reveal-delay:230ms] sm:space-y-6 xl:col-start-2 xl:row-start-1 xl:row-span-3">
        <SpendingChartCard
          month={month}
          currentMonth={currentMonth}
          categories={monthlyExpenseCategories}
          comparison={previous}
          historyParams={historyParams}
          hasError={Boolean(error) || balanceError}
        />
        <RepaymentsCard repayments={repayments} reservations={reservations} nextMonth={nextMonth}
          today={today} accounts={accounts ?? []} labels={savedLabels ?? []} status={status}
          initialDirection={repaymentView === "receive" ? "to_receive" : "to_pay"} />
      </div>

      <div className="dashboard-reveal-group grid min-w-0 grid-cols-1 items-start gap-4 [--dashboard-reveal-delay:330ms] sm:gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:col-start-1 xl:row-start-3">
        <MonthSummary
          income={monthlyIncome}
          expenses={monthlyExpenses}
          expenseCategories={monthlyExpenseCategories}
          previous={previous}
          month={month}
          currentMonth={currentMonth}
          historyParams={historyParams}
          savings={monthlySavings}
          savingsGoal={savingsGoalCents}
          savingsPaused={savingsPaused}
          categoryBudgets={categoryBudgets}
          targetsError={targetsError}
          hasSavingsAccount={savingsAccountIds.size > 0}
          hasError={Boolean(error) || balanceError}
        />
        <RecentTransactions
          recentTransactions={recentTransactions}
          accountNames={accountNames}
          historyError={Boolean(historyError)}
          filters={transactionFilters}
          dateRangeError={dateRangeError}
          page={transactionPage}
          hasNextPage={hasNextTransactionPage}
          options={historyOptions}
          matchingCount={matchingTransactionCount}
          currentMonth={currentMonth}
          summaryMonth={month === currentMonth ? undefined : month}
          summaryComparison={previous?.month === compare ? previous?.month : undefined}
          categories={transactionCategories}
          savedLabels={savedLabels ?? []}
          receiptCategories={receiptCategories}
          status={status}
        />
      </div>
    </main>
  );
}

function DashboardAction({
  label,
  icon,
  open,
  children,
}: {
  label: string;
  icon: ReactNode;
  open: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="animated-disclosure group min-w-0 rounded-2xl border bg-card shadow-sm">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-600 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200">
          {icon}
        </span>
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t">{children}</div>
    </details>
  );
}
