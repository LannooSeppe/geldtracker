import { BookingPanel } from "./booking-panel";
import Link from "next/link";
import { Suspense } from "react";
import { PageLoader } from "./page-loader";
import { parseTransactionFilters } from "./transaction-history";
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
    calendar,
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
    <main id="overzicht" className="mx-auto grid w-full max-w-[92rem] grid-cols-1 items-start gap-4 px-3 py-4 sm:gap-6 sm:p-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6">
        <section
          aria-labelledby="accounts-heading"
          className="dashboard-reveal rounded-3xl border border-primary/25 bg-gradient-to-br from-accent via-background to-primary/10 p-4 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
            <h1 id="accounts-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Mijn rekeningen</h1>
            <Link href="/protected/accounts" aria-label="Rekeningen beheren" prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border bg-card px-3 text-sm font-medium hover:bg-accent">
              {accounts?.length === 0 ? "Rekening toevoegen" : "Beheren"}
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

        {accounts && accounts.length > 0 && (
          <BookingPanel key={status ?? "new"} status={status} transfer={accounts.length >= 2
            ? <TransferForm defaultDate={today} accounts={accounts} status={status} />
            : null}>
            <TransactionForm accounts={accounts} categories={savedLabels ?? plainLabels(transactionCategories)} status={status} defaultDate={today} />
          </BookingPanel>
        )}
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
      <div className="dashboard-reveal-group grid min-w-0 grid-cols-1 gap-4 [--dashboard-reveal-delay:230ms] sm:gap-6">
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
        <MonthSummary
          calendar={calendar}
          today={today}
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
      </div>
    </main>
  );
}
