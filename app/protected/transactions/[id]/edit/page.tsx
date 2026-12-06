import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "../../../actions/require-user";
import { updateTransaction } from "../../../actions/update-transaction";
import { storedReceiptItemsSchema } from "../../../receipt-items";
import { ReceiptItemsEditor } from "../../../receipt-items-editor";
import { TransactionFields } from "../../../transaction-fields";

type EditTransactionPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
};

export default function EditTransactionPage(props: EditTransactionPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <h1 className="text-3xl font-bold">Transactie bewerken</h1>
      <Suspense fallback={<p>Transactie laden.</p>}>
        <EditTransactionForm {...props} />
      </Suspense>
    </main>
  );
}

async function EditTransactionForm({ params, searchParams }: EditTransactionPageProps) {
  const [{ id }, { status }, { supabase, user }] = await Promise.all([
    params,
    searchParams,
    requireUser(),
  ]);

  const [
    { data: transaction, error: transactionError },
    { data: accounts, error: accountError },
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, account_id, type, description, category, transaction_date, amount_cents, receipt_items")
      .eq("id", id)
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .maybeSingle(),
    supabase.from("accounts").select("id, name").order("created_at"),
  ]);

  if (transactionError || accountError || !accounts) {
    return (
      <>
        <p role="alert">De transactie kon niet worden geladen.</p>
        <Link href="/protected#recente-transacties" className="underline">Terug naar transacties</Link>
      </>
    );
  }
  if (!transaction) notFound();

  const receiptItems = storedReceiptItemsSchema.safeParse(transaction.receipt_items ?? []);
  const save = updateTransaction.bind(null, transaction.id);
  return (
    <form action={save} className="space-y-4 rounded-lg border p-4">
      <TransactionFields accounts={accounts} transaction={transaction} />

      {receiptItems.success && <ReceiptItemsEditor initialItems={receiptItems.data} />}

      {status === "receipt-items-invalid" && (
        <p role="alert">Controleer de productnamen, labels, aantallen en bedragen.</p>
      )}
      {status === "invalid" && (
        <p role="alert">Kies een rekening, vul alle velden in en gebruik een positief bedrag, zoals 6,50.</p>
      )}
      {status === "failed" && (
        <p role="alert">De wijzigingen konden niet worden opgeslagen.</p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="rounded bg-primary px-4 py-2 text-primary-foreground">
          Wijzigingen opslaan
        </button>
        <Link href="/protected#recente-transacties" className="underline">Annuleren</Link>
        <Link
          href={"/protected/transactions/" + encodeURIComponent(transaction.id) + "/delete"}
          prefetch={false}
          className="text-sm text-destructive underline"
        >
          Transactie verwijderen
        </Link>
      </div>
    </form>
  );
}
