import { euro } from "@/lib/format";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { z } from "zod";
import { deleteTransfer } from "@/features/transactions/actions/delete-transfer";
import { transactionsHref } from "@/features/transactions/transaction-params";
import { requireUser } from "@/lib/supabase/require-user";

type DeleteTransferProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; back?: string }>;
};

const dateFormat = new Intl.DateTimeFormat("nl-BE", { dateStyle: "long", timeZone: "UTC" });

export default function DeleteTransferPage(props: DeleteTransferProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Overschrijving verwijderen" backHref="/protected/transactions" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Overschrijving laden" />}>
        <ConfirmDelete {...props} />
      </Suspense>
    </main>
  );
}

async function ConfirmDelete({ params, searchParams }: DeleteTransferProps) {
  const [{ id }, { status, back }, { supabase, user }] = await Promise.all([
    params, searchParams, requireUser(),
  ]);

  if (!z.guid().safeParse(id).success) notFound();

  const { data: bookings, error } = await supabase
    .from("transactions")
    .select("account_id, type, amount_cents, transaction_date")
    .eq("transfer_id", id)
    .eq("user_id", user.id);

  if (error) {
    return <p role="alert">De overschrijving kon niet worden geladen.</p>;
  }
  if (!bookings?.length && status !== "delete-failed") notFound();

  const outgoing = bookings?.find((booking) => booking.type === "expense");
  const incoming = bookings?.find((booking) => booking.type === "income");

  if (bookings?.length !== 2 || !outgoing || !incoming ||
    outgoing.account_id === incoming.account_id ||
    outgoing.amount_cents <= 0 ||
    outgoing.amount_cents !== incoming.amount_cents ||
    outgoing.transaction_date !== incoming.transaction_date
  ) {
    return <p role="alert">Deze overschrijving is niet beschikbaar om te verwijderen.</p>;
  }

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, name")
    .eq("user_id", user.id)
    .in("id", [outgoing.account_id, incoming.account_id]);

  const from = accounts?.find((account) => account.id === outgoing.account_id);
  const to = accounts?.find((account) => account.id === incoming.account_id);

  return (
    <form action={deleteTransfer.bind(null, id, back ?? "")} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <div>
        <p className="font-semibold">{euro.format(outgoing.amount_cents / 100)}</p>
        {from && to && <p>Van {from.name} naar {to.name}</p>}
        <time dateTime={outgoing.transaction_date}>
          {dateFormat.format(new Date(outgoing.transaction_date))}
        </time>
      </div>
      <p>Beide regels gaan naar de prullenbak. De app herberekent de saldi van beide rekeningen.</p>
      {status === "delete-failed" && (
        <p role="alert">De overschrijving kon niet worden verwijderd.</p>
      )}
      <div className="grid grid-cols-2 gap-2 text-sm font-medium">
        <button type="submit" className="min-h-11 rounded-xl border border-destructive px-4 py-2 font-semibold text-destructive">
          Naar prullenbak
        </button>
        <Link href={transactionsHref(back)} className="flex min-h-11 items-center justify-center rounded-xl border px-3 hover:bg-accent">Annuleren</Link>
      </div>
    </form>
  );
}
