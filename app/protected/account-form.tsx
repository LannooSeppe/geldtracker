import { addAccount } from "./actions/account";
import { AccountSubmitButton } from "./account-submit-button";

export function AccountForm({ status, management = false }: { status?: string; management?: boolean }) {
  const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";

  return (
    <form action={addAccount} className="min-w-0 space-y-4 p-4">
      {management && <input type="hidden" name="source" value="accounts" />}
      <label className="block">
        Naam
        <input
          name="name"
          maxLength={80}
          placeholder="Bijv. Dagelijks of Gezamenlijk"
          required
          className={fieldClass}
        />
      </label>

      <label className="block">
        Type
        <select name="type" className={fieldClass}>
          <option value="checking">Zichtrekening</option>
          <option value="savings">Spaarboek</option>
        </select>
      </label>

      <label className="block">
        Beginsaldo in euro
        <input
          name="balance"
          inputMode="decimal"
          placeholder="Bijv. 125,50"
          required
          className={fieldClass}
        />
      </label>

      {status === "account-duplicate" && <p role="alert">Je hebt al een rekening met die naam. Kies een andere naam.</p>}
      {status === "invalid" && (
        <p role="alert">Vul een naam en een bedrag in, bijvoorbeeld 125,50.</p>
      )}
      {status === "failed" && (
        <p role="alert">Opslaan is mislukt. Probeer opnieuw.</p>
      )}

      <AccountSubmitButton />
    </form>
  );
}
