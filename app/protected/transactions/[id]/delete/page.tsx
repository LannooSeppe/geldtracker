import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteTransaction } from "../../../actions/delete-transaction";
import { requireUser } from "../../../actions/require-user";

type ConfirmDeleteProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
};

const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const dateFormat = new Intl.DateTimeFormat("nl-BE", { dateStyle: "long", timeZone: "UTC" });

export default function DeleteTransactionPage(props: ConfirmDeleteProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <h1 className="text-3xl font-bold">Transactie verwijderen</h1>
      <Suspense fallback={<p>Transactie laden.</p>}>
        <ConfirmDelete {...props} />
      </Suspense>
    </main>
  );
}

async function ConfirmDelete({ params, searchParams }: ConfirmDeleteProps) {
  const [{ id }, { status }, { supabase, user }] = await Promise.all([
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
    return (
      <>
        <p role="alert">De transactie kon niet worden geladen.</p>
        <Link href="/protected#recente-transacties" className="underline">Terug naar transacties</Link>
      </>
    );
  }
  if (!transaction) notFound();

  const signedCents = transaction.type === "expense"
    ? -transaction.amount_cents
    : transaction.amount_cents;

  return (
    <form action={deleteTransaction.bind(null, transaction.id)} className="space-y-4 rounded-lg border p-4">
      <div>
        <p className="font-semibold">{transaction.description}</p>
        <p>{euro.format(signedCents / 100)}</p>
        <time dateTime={transaction.transaction_date}>
          {dateFormat.format(new Date(transaction.transaction_date))}
        </time>
      </div>
      <p>Deze boeking en haar aankoopregels worden definitief verwijderd.</p>
      {status === "delete-failed" && (
        <p role="alert">De transactie kon niet worden verwijderd.</p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="rounded border border-destructive px-4 py-2 font-semibold text-destructive">
          Definitief verwijderen
        </button>
        <Link
          href={"/protected/transactions/" + encodeURIComponent(transaction.id) + "/edit"}
          className="underline"
        >
          Annuleren
        </Link>
      </div>
    </form>
  );
}
