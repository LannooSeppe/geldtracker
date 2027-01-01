"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/require-user";
import { brusselsDate } from "@/lib/monthly-calendar";

const batch = z.object({
  account: z.uuid(),
  version: z.string().length(32),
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
    .min(1)
    .max(150),
});

export async function confirmImport(input: unknown) {
  const { supabase } = await requireUser();
  const parsed = batch.safeParse(input);
  if (!parsed.success) return "Controleer je bedragen, datums en labels.";
  const { account, version, rows } = parsed.data;
  const { error } = await supabase.rpc("tracker_import", {
    p_account: account,
    p_version: version,
    p_rows: rows,
  });
  if (error)
    return error.message.includes("stale_import")
      ? "Je boekingen zijn gewijzigd. Vernieuw de vergelijking voordat je verdergaat."
      : "Import kon niet worden bevestigd. Vernieuw de vergelijking en controleer de koppelingen.";
  revalidatePath("/protected", "layout");
  return null;
}

export async function snapshot(
  id: string,
): Promise<import("./match").Snapshot | null> {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) return null;
  const { data, error } = await supabase.rpc("bank_import_state", {
    p_account: id,
  });
  return error ? null : data;
}
