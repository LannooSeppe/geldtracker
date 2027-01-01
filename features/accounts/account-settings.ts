import { isLabelColor, type LabelColor } from "@/features/labels/label-style";
import type { createClient } from "@/lib/supabase/server";

export const accountIcons = {
  auto: "Automatisch", card: "Kaart", bank: "Bank", wallet: "Portefeuille", piggy: "Spaarvarken",
  home: "Huis", people: "Samen", travel: "Reizen", car: "Auto", gift: "Cadeau", study: "Studie",
};
export type AccountIconName = keyof typeof accountIcons;
export type AccountSettings = {
  color: LabelColor | null;
  icon: AccountIconName;
  digits: string | null;
  position: number;
};
export const noSettings: AccountSettings = { color: null, icon: "auto", digits: null, position: 1000 };

export function isAccountIcon(value: unknown): value is AccountIconName {
  return typeof value === "string" && Object.hasOwn(accountIcons, value);
}

// Returns null while the account_settings migration has not been applied. The app then uses defaults.
export async function getAccountSettings(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string,
) {
  const { data, error } = await supabase.from("account_settings")
    .select("account_id, color, icon, digits, position").eq("user_id", userId);
  if (error || !data) return null;
  return new Map<string, AccountSettings>(data.map((row) => [row.account_id, {
    color: isLabelColor(row.color) ? row.color : null,
    icon: isAccountIcon(row.icon) ? row.icon : "auto",
    digits: row.digits,
    position: row.position,
  }]));
}

// Keeps the original order for accounts that were never moved.
export function withSettings<T extends { id: string }>(accounts: T[], settings: Map<string, AccountSettings> | null) {
  return accounts.map((account) => ({ ...account, ...(settings?.get(account.id) ?? noSettings) }))
    .sort((a, b) => a.position - b.position);
}
