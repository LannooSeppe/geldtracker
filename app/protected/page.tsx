import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "./page-loader";
import { AccountList } from "./account-list";
import { AvailableBudget } from "./available-budget";
import { BookingPanel } from "./booking-panel";
import { getDashboardData } from "./dashboard-data";
import { MonthBalance, RecentPreview } from "./overview-cards";
import { RepaymentsCard } from "./repayments-card";
import { TransactionForm } from "./transaction-form";
import { plainLabels } from "./label-style";
import { TransferForm } from "./transfer-form";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function ProtectedPage(props: Props) {
  return (
    <Suspense fallback={<PageLoader label="Rekeningen laden" />}>
      <AccountsDashboard {...props} />
    </Suspense>
  );
}

async function AccountsDashboard({ searchParams }: Props) {
  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : undefined;
  const repaymentView = params.repaymentView;

  // Keep old filtered dashboard links useful after splitting the pages.
  const legacy = new URLSearchParams();
  for (const key of ["account", "type", "page", "from", "to", "q", "category", "receiptCategory", "sort", "size"]) {
    const value = params[key];
    if (typeof value === "string" && value) legacy.set(key, value);
  }
  const history = legacy.size > 0;
  if (typeof params.month === "string") legacy.set("month", params.month);
  if (typeof params.compare === "string") legacy.set("compare", params.compare);
  if (!status && legacy.size) redirect((history ? "/protected/transactions?" : "/protected/month?") + legacy);

  const {
    accounts, error, balanceError, changes, income, expenses, savedLabels, month, today, nextMonth,
    repayments, reservations, transactionCategories, recentTransactions, historyError, availableBudget,
  } = await getDashboardData();

  return (
    <main id="overzicht" className="mx-auto grid w-full max-w-[86rem] grid-cols-1 items-start gap-4 px-3 py-4 sm:gap-6 sm:p-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="contents lg:grid lg:min-w-0 lg:grid-cols-1 lg:gap-6">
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
        <div className="order-2 min-w-0 lg:order-none">
          <RecentPreview recentTransactions={recentTransactions} savedLabels={savedLabels} historyError={historyError} />
        </div>
      </div>
      <div className="contents lg:grid lg:min-w-0 lg:grid-cols-1 lg:gap-6">
        <MonthBalance month={month} income={income} expenses={expenses} hasError={Boolean(error) || balanceError} />
        <div className="order-3 min-w-0 lg:order-none">
          <RepaymentsCard repayments={repayments} reservations={reservations} nextMonth={nextMonth}
            today={today} accounts={accounts ?? []} labels={savedLabels ?? []} status={status}
            initialDirection={repaymentView === "receive" ? "to_receive" : "to_pay"} />
        </div>
      </div>
    </main>
  );
}
