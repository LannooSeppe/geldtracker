"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

export async function addTransfer(formData: FormData) {
  return saveTransfer(formData, "/protected?status=");
}

export async function addQuickTransfer(formData: FormData) {
  return saveTransfer(formData, "/protected/quick?entry=transfer&status=");
}

async function saveTransfer(formData: FormData, statusPath: string) {
  const { supabase } = await requireUser();

  const fromAccount = String(formData.get("from_account") ?? "");
  const toAccount = String(formData.get("to_account") ?? "");
  const date = String(formData.get("date") ?? "");
  const cents = parseAmountCents(formData.get("amount"), {
    allowNegative: false,
  });

  if (
    !fromAccount ||
    !toAccount ||
    fromAccount === toAccount ||
    !date ||
    cents === null ||
    cents <= 0
  ) {
    redirect(statusPath + "transfer-invalid");
  }

  const { error } = await supabase.rpc("transfer_between_accounts", {
    p_from_account: fromAccount,
    p_to_account: toAccount,
    p_amount_cents: cents,
    p_date: date,
  });

  if (error) redirect(statusPath + "transfer-failed");

  revalidatePath("/protected", "layout");
  redirect(statusPath + "transfer-added");
}
