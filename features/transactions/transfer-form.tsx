import { AccountPicker } from "@/features/accounts/account-picker";
import { addQuickTransfer, addTransfer } from "@/features/transactions/actions/add-transfer";
import { CalendarField } from "@/components/calendar-field";

type TransferFormProps = {
  accounts: { id: string; name: string; type: string }[];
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
        <AccountPicker key={name} name={name} label={label} accounts={accounts} />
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

      <button className="min-h-11 rounded-xl bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90">
        Overschrijving opslaan
      </button>
    </form>
  );
}
