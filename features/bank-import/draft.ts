import type { AccountSettings } from "@/features/accounts/account-settings";
import { euro } from "@/lib/format";
import type { Context, Info, Level, Row } from "./match";

export type ImportAccount = { id: string; name: string; type: string } & AccountSettings;
export type Field = "date" | "description" | "amount" | "choice" | "category" | "other";
export type Errors = Partial<Record<Field, string>>;
export type Draft = Row & {
  // Fixed after the scan, so a line does not jump to another group while you edit it.
  group: Level;
  amountText?: string;
  credit?: boolean;
  processed?: boolean;
};

export const money = (n: number) => euro.format(n / 100);
export const decimal = (n: number | null) =>
  n === null ? "" : (n / 100).toFixed(2).replace(".", ",");
export const field =
  "mt-1 h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base aria-invalid:border-red-500";
export const card = "min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6";
export const primary =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";

export function rowErrors(
  r: Draft, info: Info, rows: Draft[], today: string, others: Context["accounts"],
) {
  const errors: Errors = {};
  if (!r.choice || r.processed) return errors;
  if (info.blocked) errors.choice = info.blocked;
  if (!r.description.trim()) errors.description = "Vul een omschrijving in.";
  else if (r.description.trim().length > 180)
    errors.description = "Gebruik maximaal 180 tekens.";
  const date = new Date((r.date || "") + "T00:00:00Z");
  if (
    !r.date ||
    r.date < "0001-01-01" ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== r.date
  )
    errors.date = "Kies een geldige datum.";
  else if (r.date > today) errors.date = "De datum ligt in de toekomst.";
  if (!r.cents || !Number.isSafeInteger(r.cents))
    errors.amount = "Vul een bedrag boven € 0 in met maximaal 2 decimalen.";
  else if (Math.abs(r.cents) > 2147483647)
    errors.amount = "Maximaal € 21.474.836,47.";
  if (r.choice === "add" && !r.category.trim())
    errors.category = "Kies een label of vul er een in.";
  if (r.choice === "move" && !others.some((a) => a.id === r.other))
    errors.other = "Kies de andere rekening.";
  if (r.choice.startsWith("link:")) {
    if (!info.candidates.some((b) => !b.alias && "link:" + b.id === r.choice))
      errors.choice = "Deze koppeling past niet meer. Kies opnieuw.";
    else if (rows.some((b) => b !== r && b.choice === r.choice))
      errors.choice = "Deze boeking is al bij een andere regel gekozen.";
  }
  return errors;
}
