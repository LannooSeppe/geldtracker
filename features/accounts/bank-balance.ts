import type { Snapshot } from "@/features/bank-import/match";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
export type BalanceChange = { account: string; before: number; after: number };

// The bank does not know bookings with a later date, so those stay on top of its balance.
export function laterBookings(history: Snapshot["history"], today: string) {
  return history.reduce((sum, b) => (b.date > today ? sum + b.cents : sum), 0);
}

export async function readSnapshot(supabase: Client, account: string): Promise<Snapshot | null> {
  const { data, error } = await supabase.rpc("bank_import_state", { p_account: account });
  return error ? null : data;
}

export async function setTotal(supabase: Client, account: string, cents: number) {
  const { data, error } = await supabase.rpc("manage_tracker_account", {
    p_id: account, p_action: "balance", p_balance: cents,
  });
  return !error && data === "account-balance-saved";
}

export async function setBankBalance(
  supabase: Client, account: string, bankCents: number, today: string,
): Promise<BalanceChange | null> {
  const state = await readSnapshot(supabase, account);
  if (!state) return null;
  const after = bankCents + laterBookings(state.history, today);
  if (after !== state.balance && !await setTotal(supabase, account, after)) return null;
  return { account, before: state.balance, after };
}
