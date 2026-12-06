import { addQuickReceiptTransaction, addQuickTransaction, addTransaction } from "./actions/transaction";
import { ReceiptScan } from "./receipt-scan";
import { TransactionFields } from "./transaction-fields";

type TransactionFormProps = {
  accounts: { id: string; name: string }[];
  categories: string[];
  status?: string;
  mode?: "dashboard" | "quick" | "receipt";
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
    receipt: addQuickReceiptTransaction,
  }[mode];

  return (
    <form action={action} className="space-y-4 rounded-lg border p-4">
      {mode === "dashboard" && <h2 className="text-xl font-semibold">Transactie toevoegen</h2>}
      {mode === "receipt" && <ReceiptScan />}
      <TransactionFields accounts={accounts} categories={categories} defaultDate={defaultDate} />
      {mode === "dashboard" && <ReceiptScan />}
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
        <p role="alert">Vul alle velden in en gebruik een positief bedrag, zoals 6,50.</p>
      )}
      {status === "transaction-failed" && (
        <p role="alert">De transactie kon niet worden opgeslagen.</p>
      )}
      {status === "transaction-added" && (
        <p role="status">Transactie opgeslagen.</p>
      )}

      <button className="min-h-11 w-full rounded bg-primary px-4 py-2 text-primary-foreground sm:w-auto">
        Transactie opslaan
      </button>
    </form>
  );
}