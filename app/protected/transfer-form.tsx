import { addQuickTransfer, addTransfer } from "./actions/transfer";
import { CalendarField } from "./calendar-field";

type TransferFormProps = {
  accounts: { id: string; name: string }[];
  status?: string;
  quick?: boolean;
  defaultDate?: string;
};

const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";

export function TransferForm({ accounts, status, quick, defaultDate }: TransferFormProps) {
  return (
    <form action={quick ? addQuickTransfer : addTransfer} className="min-w-0 space-y-4 p-4">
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
        <CalendarField key={defaultDate} type="date" name="date" defaultValue={defaultDate} required />
      </label>

      {status === "transfer-invalid" && (
        <p role="alert">
          Kies twee verschillende rekeningen en vul een positief bedrag en een datum in.
        </p>
      )}
      {status === "transfer-failed" && (
        <p role="alert">De overschrijving kon niet worden opgeslagen.</p>
      )}

      <button className="rounded-xl bg-rose-700 px-4 py-2 font-medium text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200">
        Overschrijving opslaan
      </button>
    </form>
  );
}
