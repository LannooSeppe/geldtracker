import { ArrowLeftRight, ChevronDown, Landmark, Plus } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { parseTransactionFilters } from "./transaction-history";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import { getDashboardData } from "./dashboard-data";
import { MonthSummary } from "./month-summary";
import { brusselsDate } from "./monthly-calendar";
import { RecentTransactions } from "./recent-transactions";
import { TransactionForm } from "./transaction-form";
import { parseTransactionHistoryOptions } from "./transaction-history-options";
import { TransferForm } from "./transfer-form";

type ProtectedPageProps = {
  searchParams: Promise<{
    status?: string;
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
    <Suspense fallback={<p>Rekeningen laden.</p>}>
      <AccountsDashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountsDashboard({ searchParams }: ProtectedPageProps) {
  const params = await searchParams;
  const { status, page, sort, size, month: requestedMonth, compare, ...historyFilters } = params;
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
    month,
    monthlySavings,
    savingsGoalCents,
    categoryBudgets,
    targetsError,
    savingsAccountIds,
    balanceError,
  } = await getDashboardData(
    parseTransactionFilters(params),
    requestedPage,
    historyOptions,
    typeof requestedMonth === "string" ? requestedMonth : undefined,
    typeof compare === "string" ? compare : undefined,
  );

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <section
        aria-labelledby="accounts-heading"
        className="rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-50 via-emerald-50 to-indigo-100 p-4 dark:border-teal-900/80 dark:from-teal-950 dark:via-slate-950 dark:to-indigo-950 sm:p-6"
      >
        <h1 id="accounts-heading" className="mb-4 text-3xl font-bold tracking-tight sm:mb-5 sm:text-4xl">
          Mijn rekeningen
        </h1>
        <AccountList
          accounts={accounts}
          changes={changes}
          hasError={Boolean(error)}
          balanceError={balanceError}
        />
      </section>

      <div className="grid items-start gap-3 md:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
        {accounts && accounts.length > 0 && (
          <DashboardAction
            label="Transactie toevoegen"
            icon={<Plus aria-hidden="true" className="h-5 w-5" />}
            open={Boolean(status && (status.startsWith("receipt-") || ["transaction-added", "transaction-invalid", "transaction-failed"].includes(status)))}
          >
            <TransactionForm accounts={accounts} categories={savedLabels ?? transactionCategories} status={status} defaultDate={brusselsDate()} />
          </DashboardAction>
        )}
        {accounts && accounts.length >= 2 && (
          <DashboardAction
            label="Geld overzetten"
            icon={<ArrowLeftRight aria-hidden="true" className="h-5 w-5" />}
            open={["transfer-added", "transfer-invalid", "transfer-failed"].includes(status ?? "")}
          >
            <TransferForm accounts={accounts} status={status} />
          </DashboardAction>
        )}
        <DashboardAction
          label="Rekening toevoegen"
          icon={<Landmark aria-hidden="true" className="h-5 w-5" />}
          open={accounts?.length === 0 || ["added", "invalid", "failed"].includes(status ?? "")}
        >
          <AccountForm status={status} />
        </DashboardAction>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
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
          summaryMonth={month === currentMonth ? undefined : month}
          categories={transactionCategories}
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
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
          {icon}
        </span>
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t">{children}</div>
    </details>
  );
}
