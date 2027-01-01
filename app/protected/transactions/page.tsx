import { Suspense } from "react";
import { getTransactionsData } from "@/features/transactions/transactions-data";
import { isCalendarMonth } from "@/lib/monthly-calendar";
import { PageLoader } from "@/components/page-loader";
import { RecentTransactions } from "@/features/transactions/recent-transactions";
import { parseTransactionFilters } from "@/features/transactions/transaction-history";
import { parseTransactionHistoryOptions } from "@/features/transactions/transaction-history-options";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function TransactionsPage(props: Props) {
  return (
    <Suspense fallback={<PageLoader label="Transacties laden" />}>
      <History {...props} />
    </Suspense>
  );
}

async function History({ searchParams }: Props) {
  const params = await searchParams;
  const { page, sort, size, month, compare, status } = params;
  const data = await getTransactionsData(
    parseTransactionFilters(params),
    typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1,
    parseTransactionHistoryOptions(sort, size),
  );

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-3 py-4 sm:p-6">
      <RecentTransactions {...data}
        summaryMonth={isCalendarMonth(month) ? month : undefined}
        summaryComparison={isCalendarMonth(compare) ? compare : undefined}
        status={typeof status === "string" ? status : undefined}
      />
    </main>
  );
}
