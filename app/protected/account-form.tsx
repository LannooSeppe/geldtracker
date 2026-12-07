import { addAccount } from "./actions/account";
import { AccountSubmitButton } from "./account-submit-button";

export function AccountForm({ status }: { status?: string }) {
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

  return (
    <form action={addAccount} className="min-w-0 space-y-4 p-4">
      <label className="block">
        Naam
        <input
          name="name"
          placeholder="Bijv. Mijn zichtrekening"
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
