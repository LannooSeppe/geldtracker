import { addAccount } from "./actions/account";

export function AccountForm({ status }: { status?: string }) {
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

  return (
    <form action={addAccount} className="space-y-4 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Rekening toevoegen</h2>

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
      {status === "added" && <p role="status">Rekening toegevoegd.</p>}

      <button className="rounded bg-primary px-4 py-2 text-primary-foreground">
        Rekening opslaan
      </button>
    </form>
  );
}