import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { AccountList } from "@/features/accounts/account-list";
import { AvailableBudget } from "@/features/dashboard/available-budget";
import { getDashboardData } from "@/features/dashboard/dashboard-data";
import { MonthBalance, RecentPreview } from "@/features/dashboard/overview-cards";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
  for (const key of [
    "account",
    "type",
    "page",
    "from",
    "to",
    "q",
    "category",
    "receiptCategory",
    "sort",
    "size",
  ]) {
    const value = params[key];
    if (typeof value === "string" && value) legacy.set(key, value);
  }
  const history = legacy.size > 0;
  if (typeof params.month === "string") legacy.set("month", params.month);
  if (typeof params.compare === "string") legacy.set("compare", params.compare);
  if (!status && legacy.size)
    redirect(
      (history ? "/protected/transactions?" : "/protected/month?") + legacy,
    );

  if (repaymentView || status?.match(/^(repayment|receivable)-/)) {
    const target = new URLSearchParams();
    if (status) target.set("status", status);
    if (repaymentView === "receive") target.set("repaymentView", "receive");
    redirect("/protected/planning/repayments?" + target);
  }
  const {
    accounts,
    error,
    balanceError,
    changes,
    income,
    expenses,
    savedLabels,
    month,
    today,
    repayments,
    recentTransactions,
    historyError,
    availableBudget,
  } = await getDashboardData();
  const due = repayments?.to_pay.open.filter(
    (row) => row.due_on && row.due_on <= today,
  ).length;
  const checking = accounts?.some((a) => a.type === "checking");
  const date = new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(today));
  return (
    <main
      id="overzicht"
      className="mx-auto w-full max-w-6xl space-y-5 px-4 py-3 sm:space-y-7 sm:px-7 sm:py-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Overzicht
        </h1>
        <time
          dateTime={today}
          className="text-right text-sm text-muted-foreground first-letter:uppercase"
        >
          {date}
        </time>
      </div>
      {accounts?.length === 0 ? (
        <section className="space-y-4 rounded-3xl bg-accent p-6">
          <h2 className="text-xl font-semibold">Voeg je eerste rekening toe</h2>
          <Link
            href="/protected/accounts"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            Rekening toevoegen
          </Link>
        </section>
      ) : (
        <div className="gt-summary">
          {checking && <AvailableBudget {...availableBudget} />}
          <MonthBalance
            month={month}
            income={income}
            expenses={expenses}
            hasError={Boolean(error) || balanceError}
          />
        </div>
      )}
      {!!due && (
        <Link
          className="block rounded-xl bg-accent px-4 py-3 text-sm font-medium text-primary"
          href="/protected/planning/repayments"
        >
          {due === 1
            ? "1 terugbetaling vervalt vandaag of is al vervallen"
            : due +
              " terugbetalingen vervallen vandaag of zijn al vervallen"}{" "}
          →
        </Link>
      )}
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-9">
        {accounts?.length !== 0 && (
          <section
            aria-labelledby="accounts-heading"
            className="gt-accounts min-w-0 lg:col-start-2 lg:row-start-1"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="accounts-heading"
                className="text-lg font-bold tracking-tight sm:text-xl"
              >
                Rekeningen
              </h2>
              <Link
                href="/protected/accounts"
                aria-label="Rekeningen beheren"
                prefetch={false}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
              >
                Beheren
              </Link>
            </div>
            <AccountList
              accounts={accounts}
              changes={changes}
              hasError={Boolean(error)}
              balanceError={balanceError}
            />
          </section>
        )}
        <RecentPreview
          recentTransactions={recentTransactions}
          savedLabels={savedLabels}
          historyError={historyError}
        />
      </div>
    </main>
  );
}
