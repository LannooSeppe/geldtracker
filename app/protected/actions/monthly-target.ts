"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSummaryPeriod } from "../monthly-targets";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

export async function saveMonthlyTarget(formData: FormData) {
  const { supabase, user } = await requireUser();
  const requestedMonth = formData.get("month");
  const { month } = getSummaryPeriod(requestedMonth);
  const target = formData.get("target");
  const input = formData.get("category");
  const category = typeof input === "string" ? input.trim() : "";
  const intent = formData.get("intent");
  const path = "/protected/budgets?month=" + month;

  if (
    requestedMonth !== month ||
    (target !== "savings" && (target !== "category" || !category)) ||
    category.includes("\0") ||
    (intent !== "save" && intent !== "remove")
  ) {
    redirect(path + "&status=invalid");
  }

  const key = {
    user_id: user.id,
    month: month + "-01",
    category: target === "savings" ? "" : category,
  };

  if (intent === "remove") {
    const { error } = await supabase
      .from("monthly_finance_targets")
      .delete()
      .eq("user_id", key.user_id)
      .eq("month", key.month)
      .eq("category", key.category);

    if (error) redirect(path + "&status=failed");
  } else {
    const amount = parseAmountCents(formData.get("amount"), { allowNegative: false });
    if (amount === null || amount <= 0) redirect(path + "&status=invalid");

    const { error } = await supabase
      .from("monthly_finance_targets")
      .upsert({ ...key, amount_cents: amount }, { onConflict: "user_id,month,category" });

    if (error) redirect(path + "&status=failed");
  }

  revalidatePath("/protected");
  revalidatePath("/protected/budgets");
  redirect(path + "&status=saved");
}
