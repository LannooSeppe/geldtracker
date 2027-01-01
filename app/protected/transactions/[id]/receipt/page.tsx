import { euro } from "@/lib/format";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { withBack } from "@/features/transactions/transaction-params";
import { requireUser } from "@/lib/supabase/require-user";
import { updateReceiptItems } from "@/features/receipts/actions";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { ReceiptItemsEditor } from "@/features/receipts/receipt-items-editor";
import { receiptItemRevision } from "@/features/receipts/receipt-item-revision";
import { storedReceiptItemsSchema } from "@/features/receipts/receipt-items";
import { receiptPhotoExtension } from "@/features/receipts/receipt-photo";
import { getSavedLabels } from "@/features/labels/saved-labels";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; back?: string }>;
};

const date = new Intl.DateTimeFormat("nl-BE", { dateStyle: "long", timeZone: "UTC" });

export default function ReceiptPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-5">
      <PageHeading title="Bonartikelen" backHref="/protected/transactions" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Bonartikelen laden" />}>
        <Receipt {...props} />
      </Suspense>
    </main>
  );
}

async function Receipt({ params, searchParams }: Props) {
  const [{ id }, { status, back }, { supabase, user }] = await Promise.all([params, searchParams, requireUser()]);
  if (!z.guid().safeParse(id).success) notFound();

  const [{ data: transaction, error }, { data: photo }, savedLabels] = await Promise.all([
    supabase.from("transactions").select("id, description, merchant, amount_cents, transaction_date, receipt_items")
      .eq("id", id).eq("user_id", user.id).is("transfer_id", null).maybeSingle(),
    supabase.from("transactions").select("receipt_path")
      .eq("id", id).eq("user_id", user.id).is("transfer_id", null).maybeSingle(),
    getSavedLabels(supabase, user.id),
  ]);
  if (error) return <p role="alert">De bonartikelen konden niet worden geladen.</p>;
  if (!transaction) notFound();

  const items = storedReceiptItemsSchema.safeParse(transaction.receipt_items ?? []);
  const revision = receiptItemRevision(transaction.receipt_items);
  const editHref = withBack("/protected/transactions/" + encodeURIComponent(id) + "/edit", back);

  return (
    <>
      <section className="space-y-2 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="break-words font-semibold">{transaction.merchant || transaction.description}</h2>
            <time className="text-sm text-muted-foreground" dateTime={transaction.transaction_date}>
              {date.format(new Date(transaction.transaction_date + "T00:00:00Z"))}
            </time>
          </div>
          <p className="font-semibold tabular-nums">{euro.format(transaction.amount_cents / 100)}</p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={editHref} prefetch={false} className="underline">Transactie bewerken</Link>
          {receiptPhotoExtension(photo?.receipt_path, user.id) && <a
            href={"/api/transactions/" + encodeURIComponent(id) + "/receipt"}
            target="_blank" rel="noopener noreferrer" className="underline">Bekijk bonfoto</a>}
        </div>
      </section>
      {status === "invalid" && <p role="alert">Controleer de productnamen, labels, aantallen en bedragen.</p>}
      {status === "failed" && <p role="alert">De wijzigingen konden niet worden opgeslagen.</p>}
      {status === "stale" && <p role="alert">De bon is intussen gewijzigd. De meest recente versie staat hieronder.</p>}
      {items.success ? (
        <form action={updateReceiptItems.bind(null, id, revision, back ?? "")} className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Tik op een artikel om het te bewerken.</p>
            <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Artikelen opslaan</button>
          </div>
          <ReceiptItemsEditor key={revision} initialItems={items.data} labels={savedLabels ?? []} />
        </form>
      ) : <p role="alert">Deze aankoopregels konden niet veilig worden geopend om te bewerken.</p>}
    </>
  );
}
