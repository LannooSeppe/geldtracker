import { addTransaction } from "./actions/transaction";
import { ReceiptScan } from "./receipt-scan";

type TransactionFormProps = {
  accounts: { id: string; name: string }[];
  status?: string;
};

export function TransactionForm({ accounts, status }: TransactionFormProps) {
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

  return (
    <form action={addTransaction} className="space-y-4 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Transactie toevoegen</h2>

      <label className="block">
        Rekening
        <select name="account_id" className={fieldClass}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        Type
        <select name="type" className={fieldClass}>
          <option value="expense">Uitgave</option>
          <option value="income">Inkomst</option>
        </select>
      </label>

      <label className="block">
        Bedrag in euro
        <input name="amount" inputMode="decimal" placeholder="6,50" required className={fieldClass} />
      </label>

      <label className="block">
        Omschrijving
        <input name="description" placeholder="Bijv. lunch" required className={fieldClass} />
      </label>

      <label className="block">
        Label
        <input name="category" placeholder="Bijv. eten & drinken" required className={fieldClass} />
      </label>

      <label className="block">
        Datum
        <input type="date" name="date" required className={fieldClass} />
      </label>

      <ReceiptScan />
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

      <button className="rounded bg-primary px-4 py-2 text-primary-foreground">
        Transactie opslaan
      </button>
    </form>
  );
}