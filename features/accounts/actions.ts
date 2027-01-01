"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isLabelColor } from "@/features/labels/label-style";
import { getAccountSettings, isAccountIcon, withSettings } from "./account-settings";
import { syncRecurringExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

export async function addAccount(formData: FormData) {
  const { supabase, user } = await requireUser();
  const path = "/protected/accounts";
  const name = z.string().trim().min(1).max(80).safeParse(formData.get("name"));
  const type = formData.get("type");
  const openingBalanceCents = parseAmountCents(formData.get("balance"));

  if (
    !name.success ||
    (type !== "checking" && type !== "savings") ||
    openingBalanceCents === null
  ) {
    redirect(path + "?status=invalid");
  }

  const { data: active, error: loadError } = await supabase.from("accounts")
    .select("name").eq("user_id", user.id).is("archived_at", null);
  if (loadError || !active) redirect(path + "?status=failed");
  if (active.some((account) => account.name.trim().toLowerCase() === name.data.toLowerCase())) {
    redirect(path + "?status=account-duplicate");
  }

  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name: name.data,
    type,
    opening_balance_cents: openingBalanceCents,
  });

  if (error) redirect(path + "?status=failed");

  revalidatePath("/protected", "layout");
  redirect(path + "?status=added");
}

export async function renameAccount(formData: FormData) {
  const { supabase } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = z.guid().safeParse(formData.get("id"));
  const name = z.string().trim().min(1).max(80).safeParse(formData.get("name"));
  if (!id.success || !name.success) redirect(path + "account-name-invalid");

  const { data, error } = await supabase.rpc("rename_tracker_account", {
    p_id: id.data, p_name: name.data,
  });
  if (error || typeof data !== "string") redirect(path + "account-change-failed");
  if (data === "account-renamed") revalidatePath("/protected", "layout");
  redirect(path + encodeURIComponent(data));
}

export async function changeAccountType(formData: FormData) {
  const { supabase, user } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = z.guid().safeParse(formData.get("id"));
  const type = formData.get("type");
  if (!id.success || (type !== "checking" && type !== "savings")) redirect(path + "account-change-failed");

  if (type === "checking") {
    const { data, error } = await supabase.from("accounts").select("id")
      .eq("user_id", user.id).eq("type", "savings").is("archived_at", null).neq("id", id.data).limit(1);
    if (error) redirect(path + "account-change-failed");
    if (!data.length) redirect(path + "account-last-savings");
  }
  const { data, error } = await supabase.from("accounts").update({ type })
    .eq("id", id.data).eq("user_id", user.id).is("archived_at", null).select("id");
  if (error || !data?.length) redirect(path + "account-change-failed");
  revalidatePath("/protected", "layout");
  redirect(path + "account-type-saved");
}

export async function saveAccountLook(formData: FormData) {
  const { supabase, user } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = z.guid().safeParse(formData.get("id"));
  const color = formData.get("color");
  const icon = formData.get("icon");
  const digits = String(formData.get("digits") ?? "").trim();
  if (!id.success || !isLabelColor(color) || !isAccountIcon(icon) || !/^(\d{4})?$/.test(digits)) {
    redirect(path + "account-look-invalid");
  }
  const { error } = await supabase.from("account_settings").upsert({
    account_id: id.data, user_id: user.id, color, icon, digits: digits || null,
  });
  if (error) redirect(path + "account-change-failed");
  revalidatePath("/protected", "layout");
  redirect(path + "account-look-saved");
}

export async function moveAccount(formData: FormData) {
  const { supabase, user } = await requireUser();
  const path = "/protected/accounts?status=";
  const id = String(formData.get("id"));
  const step = formData.get("direction") === "up" ? -1 : 1;
  const [{ data }, settings] = await Promise.all([
    supabase.from("accounts").select("id").eq("user_id", user.id).is("archived_at", null).order("created_at"),
    getAccountSettings(supabase, user.id),
  ]);
  if (!data || !settings) redirect(path + "account-change-failed");
  const order = withSettings(data, settings).map((account) => account.id);
  const from = order.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) redirect("/protected/accounts");
  [order[from], order[to]] = [order[to], order[from]];
  const { error } = await supabase.from("account_settings").upsert(
    order.map((account_id, position) => ({ account_id, user_id: user.id, position })),
  );
  if (error) redirect(path + "account-change-failed");
  revalidatePath("/protected", "layout");
  redirect("/protected/accounts");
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
