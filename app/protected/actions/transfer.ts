"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

export async function addTransfer(formData: FormData) {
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
    redirect("/protected?status=transfer-invalid");
  }

  const { error } = await supabase.rpc("transfer_between_accounts", {
    p_from_account: fromAccount,
    p_to_account: toAccount,
    p_amount_cents: cents,
    p_date: date,
  });

  if (error) redirect("/protected?status=transfer-failed");

  revalidatePath("/protected");
  redirect("/protected?status=transfer-added");
}
