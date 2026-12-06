import { Suspense } from "react";
import { parseTransactionFilters } from "./transaction-history";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import { getDashboardData } from "./dashboard-data";
import { MonthSummary } from "./month-summary";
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
  }>;
};

export default function ProtectedPage({ searchParams }: ProtectedPageProps) {
  return (
    <Suspense fallback={<p>Rekeningen laden…</p>}>
      <AccountsDashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountsDashboard({ searchParams }: ProtectedPageProps) {
  const params = await searchParams;
  const { status, page, sort, size, month: requestedMonth, ...historyFilters } = params;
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
  );
  

  return (
    <main className="mx-auto w-full max-w-xl space-y-8 p-5">
      <h1 className="text-3xl font-bold">Mijn rekeningen</h1>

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

      <AccountList
        accounts={accounts}
        changes={changes}
        hasError={Boolean(error)}
        balanceError={balanceError}
      />

      <AccountForm status={status} />
      {accounts && accounts.length > 0 && (
        <TransactionForm accounts={accounts} categories={transactionCategories} status={status} />
      )}
      {accounts && accounts.length >= 2 && (
        <TransferForm accounts={accounts} status={status} />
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
        summaryMonth={month === currentMonth ? undefined : month}
        categories={transactionCategories}
        receiptCategories={receiptCategories}
        status={status}
      />
    </main>
  );
}