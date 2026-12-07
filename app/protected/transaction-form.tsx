import type { SavedLabel } from "./label-style";
import { addQuickIncome, addQuickReceiptTransaction, addQuickTransaction, addTransaction } from "./actions/transaction";
import { ReceiptText } from "lucide-react";
import { ReceiptScan } from "./receipt-scan";
import { TransactionFields } from "./transaction-fields";

type TransactionFormProps = {
  accounts: { id: string; name: string }[];
  categories: SavedLabel[];
  status?: string;
  mode?: "dashboard" | "quick" | "income" | "receipt";
  defaultDate?: string;
};

export function TransactionForm({
  accounts,
  categories,
  status,
  mode = "dashboard",
  defaultDate,
}: TransactionFormProps) {
  const action = {
    dashboard: addTransaction,
    quick: addQuickTransaction,
    income: addQuickIncome,
    receipt: addQuickReceiptTransaction,
  }[mode];

  return (
    <form action={action} className={mode === "dashboard"
      ? "min-w-0 space-y-4 p-4"
      : "min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm"}>

      {mode === "receipt" && <ReceiptScan labels={categories} />}
      <TransactionFields accounts={accounts} categories={categories} defaultDate={defaultDate}
        defaultType={mode === "income" ? "income" : "expense"} />
      {mode === "dashboard" && (
        <details className="animated-disclosure rounded-xl border">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
            <ReceiptText aria-hidden="true" className="h-4 w-4" />
            Bon of aankoopregels toevoegen
          </summary>
          <div className="px-3 pb-3"><ReceiptScan labels={categories} /></div>
        </details>
      )}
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


      {status === "transaction-invalid" && (
        <p role="alert">Kies een rekening, label en datum en gebruik een positief bedrag, zoals 6,50.</p>
      )}
      {status === "transaction-failed" && (
        <p role="alert">De transactie kon niet worden opgeslagen.</p>
      )}
      {status === "transaction-added" && (
        <p role="status">Transactie opgeslagen.</p>
      )}

      <button className="min-h-11 w-full px-4 py-2 sm:w-auto rounded-xl bg-rose-700 font-medium text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200">
        Transactie opslaan
      </button>
    </form>
  );
}
