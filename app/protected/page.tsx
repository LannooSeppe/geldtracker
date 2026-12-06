import { Suspense } from "react";
import { AccountForm } from "./account-form";
import { AccountList } from "./account-list";
import { getDashboardData } from "./dashboard-data";
import { MonthSummary } from "./month-summary";
import { RecentTransactions } from "./recent-transactions";
import { TransactionForm } from "./transaction-form";
import { TransferForm } from "./transfer-form";

type ProtectedPageProps = {
  searchParams: Promise<{
    status?: string;
    account?: string | string[];
    type?: string | string[];
    page?: string | string[];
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
  const { status, account, type, page } = await searchParams;
  const requestedPage = typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1;
  const transactionType =
    type === "income" || type === "expense" || type === "transfer"
      ? type
      : undefined;
  const {
    accounts,
    error,
    recentTransactions,
    historyError,
    transactionFilters,
    transactionPage,
    hasNextTransactionPage,
    accountNames,
    changes,
    monthlyIncome,
    monthlyExpenses,
    monthlySavings,
    savingsGoalCents,
    savingsAccountIds,
    balanceError,
  } = await getDashboardData(
    {
      accountId: typeof account === "string" ? account : undefined,
      type: transactionType,
    },
    requestedPage,
  );
  

  return (
    <main className="mx-auto w-full max-w-xl space-y-8 p-5">
      <h1 className="text-3xl font-bold">Mijn rekeningen</h1>

      <MonthSummary
        income={monthlyIncome}
        expenses={monthlyExpenses}
        savings={monthlySavings}
        savingsGoal={savingsGoalCents}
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
        <TransactionForm accounts={accounts} status={status} />
      )}
      {accounts && accounts.length >= 2 && (
        <TransferForm accounts={accounts} status={status} />
      )}

      <RecentTransactions
        recentTransactions={recentTransactions}
        accountNames={accountNames}
        historyError={Boolean(historyError)}
        filters={transactionFilters}
        page={transactionPage}
        hasNextPage={hasNextTransactionPage}
      />
    </main>
  );
}