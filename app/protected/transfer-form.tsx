import { addTransfer } from "./actions/transfer";

type TransferFormProps = {
  accounts: { id: string; name: string }[];
  status?: string;
};

const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

export function TransferForm({ accounts, status }: TransferFormProps) {
  return (
    <form action={addTransfer} className="space-y-4 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Geld overzetten</h2>

      {[
        { name: "from_account", label: "Van rekening" },
        { name: "to_account", label: "Naar rekening" },
      ].map(({ name, label }) => (
        <label key={name} className="block">
          {label}
          <select name={name} defaultValue="" required className={fieldClass}>
            <option value="" disabled>Kies een rekening</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
      ))}

      <label className="block">
        Bedrag in euro
        <input
          name="amount"
          inputMode="decimal"
          placeholder="Bijv. 10,00"
          required
          className={fieldClass}
        />
      </label>

      <label className="block">
        Datum
        <input type="date" name="date" required className={fieldClass} />
      </label>

      {status === "transfer-invalid" && (
        <p role="alert">
          Kies twee verschillende rekeningen en vul een positief bedrag en een datum in.
        </p>
      )}
      {status === "transfer-failed" && (
        <p role="alert">De overschrijving kon niet worden opgeslagen.</p>
      )}
      {status === "transfer-added" && (
        <p role="status">Overschrijving opgeslagen.</p>
      )}

      <button className="rounded bg-primary px-4 py-2 text-primary-foreground">
        Overschrijving opslaan
      </button>
    </form>
  );
}