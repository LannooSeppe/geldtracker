"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readSnapshot, setBankBalance, setTotal, type BalanceChange } from "@/features/accounts/bank-balance";
import { syncRecurringExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { requireUser } from "@/lib/supabase/require-user";
import { brusselsDate } from "@/lib/monthly-calendar";

const cents = z.number().int().min(-99999999999999).max(99999999999999);
const batch = z.object({
  account: z.uuid(),
  version: z.string().length(32),
  balances: z.array(z.object({ account: z.uuid(), cents })).max(20)
    .refine((list) => new Set(list.map((b) => b.account)).size === list.length),
  rows: z
    .array(
      z
        .object({
          cents: z
            .number()
            .int()
            .min(-2147483647)
            .max(2147483647)
            .refine((n) => n !== 0),
          date: z.iso
            .date()
            .refine((d) => d <= brusselsDate() && d >= "0001-01-01"),
          description: z.string().trim().min(1).max(180),
          category: z.string().trim().max(100),
          other: z.uuid().nullable(),
          link: z.uuid().nullable(),
          alias: z.string().trim().min(1).max(180),
          ref: z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .nullable(),
        })
        .refine((r) => r.link || r.other || r.category),
    )
    .max(150),
}).refine((b) => b.rows.length || b.balances.length);

const stale = "Je boekingen zijn gewijzigd. Vernieuw de vergelijking voordat je verdergaat.";
export type ImportResult =
  | { error: string }
  | { error: null; changes: BalanceChange[]; failed: string[] };

export async function confirmImport(input: unknown): Promise<ImportResult> {
  const { supabase } = await requireUser();
  const parsed = batch.safeParse(input);
  if (!parsed.success) return { error: "Controleer je bedragen, datums en labels." };
  const { account, version, rows, balances } = parsed.data;
  if (rows.length) {
    const { error } = await supabase.rpc("tracker_import", {
      p_account: account,
      p_version: version,
      p_rows: rows,
    });
    if (error)
      return {
        error: error.message.includes("stale_import")
          ? stale
          : "Import kon niet worden bevestigd. Vernieuw de vergelijking en controleer de koppelingen.",
      };
  } else if ((await readSnapshot(supabase, account))?.version !== version) return { error: stale };

  // The bookings are saved from here on. A balance that fails is reported, never retried blindly.
  const changes: BalanceChange[] = [];
  const failed: string[] = [];
  const synced = !balances.length || await syncRecurringExpenses(supabase);
  for (const balance of balances) {
    const change = synced
      ? await setBankBalance(supabase, balance.account, balance.cents, brusselsDate())
      : null;
    if (change) changes.push(change);
    else failed.push(balance.account);
  }
  revalidatePath("/protected", "layout");
  return { error: null, changes, failed };
}

const undoList = z.array(z.object({ account: z.uuid(), before: cents, after: cents })).min(1).max(20);

// Only restores a balance that nobody changed since the import.
export async function undoBalances(input: unknown): Promise<boolean> {
  const { supabase } = await requireUser();
  const parsed = undoList.safeParse(input);
  if (!parsed.success) return false;
  let complete = true;
  for (const { account, before, after } of parsed.data) {
    const state = await readSnapshot(supabase, account);
    if (state?.balance === before) continue;
    if (state?.balance !== after || !await setTotal(supabase, account, before)) complete = false;
  }
  revalidatePath("/protected", "layout");
  return complete;
}

export async function snapshot(id: string) {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) return null;
  return readSnapshot(supabase, id);
}
