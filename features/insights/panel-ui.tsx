import { manage } from "./actions";

export const card = "min-w-0 space-y-4 rounded-3xl border bg-card p-4 sm:p-5";
export const field =
  "mt-1 block h-11 min-w-0 w-full rounded-xl border bg-background px-3 text-base";
export const btn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground";
export const note = "text-sm text-muted-foreground";
export const heading = "text-lg font-bold tracking-tight";

export const failed = (
  <p role="alert" className={card}>
    Laden mislukt. Controleer je verbinding en de database-update voor
    Inzichten.
  </p>
);

export function Drop({ op, id }: { op: string; id: string }) {
  return (
    <form action={manage} className="flex flex-wrap items-center gap-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <label>
        <input type="checkbox" name="confirm" value="yes" required />{" "}
        Verwijderen bevestigen
      </label>
      <button name="op" value={op} className="min-h-11 text-primary underline">
        Verwijderen
      </button>
    </form>
  );
}
