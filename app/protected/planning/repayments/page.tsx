import { Suspense } from "react";
import { getDashboardData } from "@/features/dashboard/dashboard-data";
import { RepaymentsCard } from "@/features/repayments/repayments-card";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
type Props = {
  searchParams: Promise<{ repaymentView?: string; status?: string }>;
};
export default function Page(props: Props) {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <PageHeading
        title="Terugbetalingen"
        backHref="/protected/planning"
        backLabel="Naar planning"
      />
      <Suspense fallback={<PageLoader label="Terugbetalingen laden" />}>
        <Payments {...props} />
      </Suspense>
    </main>
  );
}
async function Payments({ searchParams }: Props) {
  const [
    { repaymentView, status },
    { repayments, reservations, nextMonth, today, accounts, savedLabels },
  ] = await Promise.all([searchParams, getDashboardData()]);
  return (
    <RepaymentsCard
      repayments={repayments}
      reservations={reservations}
      nextMonth={nextMonth}
      today={today}
      accounts={accounts ?? []}
      labels={savedLabels ?? []}
      status={status}
      initialDirection={repaymentView === "receive" ? "to_receive" : "to_pay"}
    />
  );
}
