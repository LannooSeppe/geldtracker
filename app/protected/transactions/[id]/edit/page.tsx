import { Copy, ReceiptText } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { requireUser } from "@/lib/supabase/require-user";
import { updateTransaction } from "@/features/transactions/actions/update-transaction";
import { transactionsHref, withBack } from "@/features/transactions/transaction-params";
import { TransactionFields } from "@/features/transactions/transaction-fields";
import { getSavedLabels } from "@/features/labels/saved-labels";

type EditTransactionPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; back?: string }>;
};

export default function EditTransactionPage(props: EditTransactionPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Transactie bewerken" backHref="/protected/transactions" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Transactie laden" />}>
        <EditTransactionForm {...props} />
      </Suspense>
    </main>
  );
}

async function EditTransactionForm({ params, searchParams }: EditTransactionPageProps) {
  const [{ id }, { status, back }, { supabase, user }] = await Promise.all([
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
    supabase.from("accounts").select("id, name, type, archived_at").eq("user_id", user.id).order("created_at"),
    getSavedLabels(supabase, user.id),
  ]);

  if (transactionError || accountError || !accounts) {
    return <p role="alert">De transactie kon niet worden geladen.</p>;
  }
  if (!transaction) notFound();

  const receiptCount = Array.isArray(transaction.receipt_items) ? transaction.receipt_items.length : 0;
  const save = updateTransaction.bind(null, transaction.id);
  const path = "/protected/transactions/" + encodeURIComponent(transaction.id);
  return (
    <form action={save} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <input type="hidden" name="back" value={back ?? ""} />
      <TransactionFields accounts={accounts.filter((account) => !account.archived_at || account.id === transaction.account_id)}
        transaction={transaction} categories={savedLabels ?? []} />

      <div className="grid grid-cols-2 gap-2">
        <Link href={withBack(path + "/receipt", back)} prefetch={false}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/20">
          <ReceiptText aria-hidden="true" size={16} />
          {receiptCount ? `Bonartikelen (${receiptCount})` : "Bonartikelen"}
        </Link>
        <Link href={"/protected/quick?" + (transaction.type === "income" ? "entry=income&" : "") + "copy=" + encodeURIComponent(transaction.id)} prefetch={false}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-accent">
          <Copy aria-hidden="true" size={16} /> Kopiëren
        </Link>
      </div>

      {status === "receipt-items-invalid" && (
        <p role="alert">Controleer de productnamen, labels, aantallen en bedragen.</p>
      )}
      {status === "invalid" && (
        <p role="alert">Kies een rekening, label en datum en gebruik een positief bedrag, zoals 6,50. De winkelnaam mag maximaal 200 tekens bevatten.</p>
      )}
      {status === "failed" && (
        <p role="alert">De wijzigingen konden niet worden opgeslagen.</p>
      )}

      <div className="grid grid-cols-2 gap-2 text-sm font-medium">
        <button type="submit" className="col-span-2 min-h-11 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground hover:opacity-90">
          Wijzigingen opslaan
        </button>
        <Link href={transactionsHref(back)} className="flex min-h-11 items-center justify-center rounded-xl border px-3 hover:bg-accent">Annuleren</Link>
        <Link
          href={withBack(path + "/delete", back)}
          prefetch={false}
          className="flex min-h-11 items-center justify-center rounded-xl border px-3 text-destructive hover:bg-accent"
        >
          Verwijderen
        </Link>
      </div>
    </form>
  );
}
