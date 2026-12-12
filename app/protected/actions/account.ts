"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { syncRecurringExpenses } from "../recurring-expenses";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

export async function addAccount(formData: FormData) {
  const { supabase } = await requireUser();

  const name = String(formData.get("name") ?? "").trim();
  const type = formData.get("type");
  const openingBalanceCents = parseAmountCents(formData.get("balance"));

  if (
    !name ||
    (type !== "checking" && type !== "savings") ||
    openingBalanceCents === null
  ) {
    redirect("/protected?status=invalid");
  }

  const { error } = await supabase.from("accounts").insert({
    name,
    type,
    opening_balance_cents: openingBalanceCents,
  });

  if (error) redirect("/protected?status=failed");

  revalidatePath("/protected");
  redirect("/protected?status=added");
}

export async function manageAccount(formData: FormData) {
  const { supabase } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = z.guid().safeParse(formData.get("id"));
  const intent = formData.get("intent");
  const balance = intent === "balance" ? parseAmountCents(formData.get("balance")) : null;
  if (!id.success || (intent !== "archive" && intent !== "restore" && intent !== "balance") ||
    (intent === "archive" && formData.get("confirm") !== "yes") || (intent === "balance" && balance === null)) {
    redirect(path + "account-change-invalid");
  }
  if (intent !== "restore" && !await syncRecurringExpenses(supabase)) redirect(path + "account-change-failed");
  const { data: status, error } = await supabase.rpc("manage_tracker_account", {
    p_id: id.data, p_action: intent, p_balance: balance,
  });
  if (error || typeof status !== "string") redirect(path + "account-change-failed");
  revalidatePath("/protected", "layout");
  redirect(path + encodeURIComponent(status));
}

export async function deleteArchivedAccount(formData: FormData) {
  const { supabase } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = z.guid().safeParse(formData.get("id"));
  if (!id.success || formData.get("confirm") !== "yes") redirect(path + "account-delete-unconfirmed");

  const { data: status, error } = await supabase.rpc("delete_archived_tracker_account", { p_id: id.data });
  if (error || typeof status !== "string") redirect(path + "account-change-failed");
  if (status === "account-deleted") revalidatePath("/protected", "layout");
  redirect(path + encodeURIComponent(status));
}
