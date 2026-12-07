import Link from "next/link";
import { PageHeading } from "../../../page-heading";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "../../../page-loader";
import { requireUser } from "../../../actions/require-user";
import { updateTransaction } from "../../../actions/update-transaction";
import { storedReceiptItemsSchema } from "../../../receipt-items";
import { ReceiptItemsEditor } from "../../../receipt-items-editor";
import { TransactionFields } from "../../../transaction-fields";
import { getSavedLabels } from "../../../saved-labels";

type EditTransactionPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
};

export default function EditTransactionPage(props: EditTransactionPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Transactie bewerken" backHref="/protected#recente-transacties" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Transactie laden" />}>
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
    savedLabels,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, account_id, type, description, merchant, category, transaction_date, amount_cents, receipt_items")
      .eq("id", id)
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .maybeSingle(),
    supabase.from("accounts").select("id, name, archived_at").order("created_at"),
    getSavedLabels(supabase, user.id),
  ]);

  if (transactionError || accountError || !accounts) {
    return <p role="alert">De transactie kon niet worden geladen.</p>;
  }
  if (!transaction) notFound();

  const receiptItems = storedReceiptItemsSchema.safeParse(transaction.receipt_items ?? []);
  const save = updateTransaction.bind(null, transaction.id);
  return (
    <form action={save} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <TransactionFields accounts={accounts.filter((account) => !account.archived_at || account.id === transaction.account_id)}
        transaction={transaction} categories={savedLabels ?? []} />

      {receiptItems.success && <ReceiptItemsEditor initialItems={receiptItems.data} labels={savedLabels ?? []} />}

      {status === "receipt-items-invalid" && (
        <p role="alert">Controleer de productnamen, labels, aantallen en bedragen.</p>
      )}
      {status === "invalid" && (
        <p role="alert">Kies een rekening, label en datum en gebruik een positief bedrag, zoals 6,50. De winkelnaam mag maximaal 200 tekens bevatten.</p>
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
