import type { ComponentProps } from "react";
import type { SavedLabel } from "@/features/labels/label-style";
import { addQuickIncome, addQuickReceiptTransaction, addQuickTransaction } from "@/features/transactions/actions/add-transaction";
import { BookingButton } from "./booking-button";
import { ReceiptScan } from "@/features/receipts/receipt-scan";
import { TransactionFields } from "./transaction-fields";

type TransactionFormProps = {
  accounts: { id: string; name: string; type: string }[];
  categories: SavedLabel[];
  status?: string;
  mode: "quick" | "income" | "receipt";
  defaultDate?: string;
  copied?: ComponentProps<typeof TransactionFields>["transaction"];
};

export function TransactionForm({
  accounts,
  categories,
  status,
  mode,
  defaultDate,
  copied,
}: TransactionFormProps) {
  const action = {
    quick: addQuickTransaction,
    income: addQuickIncome,
    receipt: addQuickReceiptTransaction,
  }[mode];

  return (
    <form action={action} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      {mode === "receipt" && <ReceiptScan labels={categories} />}
      <TransactionFields accounts={accounts} categories={categories} transaction={copied} defaultDate={defaultDate}
        defaultType={mode === "income" ? "income" : "expense"} />
      {status === "receipt-items-invalid" && (
        <p role="alert">Controleer de productnamen, labels, aantallen en bedragen.</p>
      )}

      {status === "receipt-multiple" && (
        <p role="alert">Gebruik één van de twee opties per bonnetje.</p>
      )}

      {status === "receipt-invalid" && (
        <p role="alert">Kies een JPG-, PNG- of WebP-foto van maximaal 3 MB.</p>
      )}
      {status === "receipt-failed" && (
        <p role="alert">De foto kon niet worden opgeslagen. Je transactie is nog niet geboekt.</p>
      )}

      {status === "transaction-account" && (
        <p role="alert">Kies een actieve rekening voor deze transactie.</p>
      )}
      {status === "transaction-invalid" && (
        <p role="alert">Kies een rekening, label en datum en gebruik een positief bedrag, zoals 6,50.</p>
      )}
      {status === "transaction-failed" && (
        <p role="alert">De transactie kon niet worden opgeslagen.</p>
      )}

      <BookingButton />
    </form>
  );
}
