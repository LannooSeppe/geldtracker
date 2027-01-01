import { euro } from "@/lib/format";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { deleteTransaction } from "@/features/transactions/actions/delete-transaction";
import { withBack } from "@/features/transactions/transaction-params";
import { requireUser } from "@/lib/supabase/require-user";

type ConfirmDeleteProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; back?: string }>;
};

const dateFormat = new Intl.DateTimeFormat("nl-BE", { dateStyle: "long", timeZone: "UTC" });

export default function DeleteTransactionPage(props: ConfirmDeleteProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Transactie verwijderen" backHref="/protected/transactions" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Transactie laden" />}>
        <ConfirmDelete {...props} />
      </Suspense>
    </main>
  );
}

async function ConfirmDelete({ params, searchParams }: ConfirmDeleteProps) {
  const [{ id }, { status, back }, { supabase, user }] = await Promise.all([
    params, searchParams, requireUser(),
  ]);

  const { data: transaction, error } = await supabase
    .from("transactions")
    .select("id, description, type, amount_cents, transaction_date")
    .eq("id", id)
    .eq("user_id", user.id)
    .is("transfer_id", null)
    .maybeSingle();

  if (error) {
    return <p role="alert">De transactie kon niet worden geladen.</p>;
  }
  if (!transaction) notFound();

  const signedCents = transaction.type === "expense"
    ? -transaction.amount_cents
    : transaction.amount_cents;

  return (
    <form action={deleteTransaction.bind(null, transaction.id, back ?? "")} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <div>
        <p className="font-semibold">{transaction.description}</p>
        <p>{euro.format(signedCents / 100)}</p>
        <time dateTime={transaction.transaction_date}>
          {dateFormat.format(new Date(transaction.transaction_date))}
        </time>
      </div>
      <p>Deze boeking gaat met de bon naar de prullenbak. Gedeelde kosten en geboekte terugbetalingen zijn beschermd.</p>
      {status === "delete-failed" && (
        <p role="alert">De transactie kon niet worden verwijderd.</p>
      )}
      <div className="grid grid-cols-2 gap-2 text-sm font-medium">
        <button type="submit" className="min-h-11 rounded-xl border border-destructive px-4 py-2 font-semibold text-destructive">
          Naar prullenbak
        </button>
        <Link
          href={withBack("/protected/transactions/" + encodeURIComponent(transaction.id) + "/edit", back)}
          className="flex min-h-11 items-center justify-center rounded-xl border px-3 hover:bg-accent"
        >
          Annuleren
        </Link>
      </div>
    </form>
  );
}
