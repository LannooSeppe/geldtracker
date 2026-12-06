import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { deleteTransfer } from "../../../actions/delete-transfer";
import { requireUser } from "../../../actions/require-user";

type DeleteTransferProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
};

const transactionsPath = "/protected#recente-transacties";
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const dateFormat = new Intl.DateTimeFormat("nl-BE", { dateStyle: "long", timeZone: "UTC" });

export default function DeleteTransferPage(props: DeleteTransferProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <h1 className="text-3xl font-bold">Overschrijving verwijderen</h1>
      <Suspense fallback={<p>Overschrijving laden.</p>}>
        <ConfirmDelete {...props} />
      </Suspense>
    </main>
  );
}

async function ConfirmDelete({ params, searchParams }: DeleteTransferProps) {
  const [{ id }, { status }, { supabase, user }] = await Promise.all([
    params, searchParams, requireUser(),
  ]);

  if (!z.guid().safeParse(id).success) notFound();

  const { data: bookings, error } = await supabase
    .from("transactions")
    .select("account_id, type, amount_cents, transaction_date")
    .eq("transfer_id", id)
    .eq("user_id", user.id);

  if (error) {
    return (
      <>
        <p role="alert">De overschrijving kon niet worden geladen.</p>
        <Link href={transactionsPath} className="underline">Terug naar transacties</Link>
      </>
    );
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
    return (
      <>
        <p role="alert">Deze overschrijving is niet beschikbaar om te verwijderen.</p>
        <Link href={transactionsPath} className="underline">Terug naar transacties</Link>
      </>
    );
  }

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, name")
    .eq("user_id", user.id)
    .in("id", [outgoing.account_id, incoming.account_id]);

  const from = accounts?.find((account) => account.id === outgoing.account_id);
  const to = accounts?.find((account) => account.id === incoming.account_id);

  return (
    <form action={deleteTransfer.bind(null, id)} className="space-y-4 rounded-lg border p-4">
      <div>
        <p className="font-semibold">{euro.format(outgoing.amount_cents / 100)}</p>
        {from && to && <p>Van {from.name} naar {to.name}</p>}
        <time dateTime={outgoing.transaction_date}>
          {dateFormat.format(new Date(outgoing.transaction_date))}
        </time>
      </div>
      <p>Beide regels worden definitief verwijderd. De app herberekent de saldi van beide rekeningen.</p>
      {status === "delete-failed" && (
        <p role="alert">De overschrijving kon niet worden verwijderd.</p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="rounded border border-destructive px-4 py-2 font-semibold text-destructive">
          Definitief verwijderen
        </button>
        <Link href={transactionsPath} className="underline">Annuleren</Link>
      </div>
    </form>
  );
}
