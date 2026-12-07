import { addAccount } from "./actions/account";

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
      {status === "added" && <p role="status">Rekening toegevoegd.</p>}

      <button className="rounded-xl bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200">
        Rekening opslaan
      </button>
    </form>
  );
}
