"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { noLimitCents } from "./carry-over";
import { defaultSavingsGoalCents, getMonthlyTargets, getSummaryPeriod } from "./monthly-targets";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

export async function saveMonthlyTarget(formData: FormData) {
  const { supabase, user } = await requireUser();
  const requestedMonth = formData.get("month");
  const { month, currentMonth } = getSummaryPeriod(requestedMonth);
  const target = formData.get("target");
  const input = formData.get("category");
  const category = typeof input === "string" ? input.trim() : "";
  const intent = formData.get("intent");
  const changingPause = intent === "pause" || intent === "resume";
  const path = "/protected/budgets?month=" + month;

  if (
    requestedMonth !== month ||
    (target !== "savings" && (target !== "category" || !category)) ||
    category.includes("\0") ||
    (changingPause ? target !== "savings" || month !== currentMonth : intent !== "save" && intent !== "remove")
  ) {
    redirect(path + "&status=invalid", RedirectType.replace);
  }

  const key = {
    user_id: user.id,
    month: month + "-01",
    category: target === "savings" ? "" : category,
  };

  if (changingPause) {
    const current = await getMonthlyTargets(supabase, user.id, month);
    if (current.targetsError) redirect(path + "&status=failed", RedirectType.replace);
    const { error } = await supabase.from("monthly_finance_targets")
      .upsert({ ...key, amount_cents: current.savingsGoalCents, savings_paused: intent === "pause" }, { onConflict: "user_id,month,category" });

    if (error) redirect(path + "&status=failed", RedirectType.replace);
  } else if (intent === "remove" && target === "category") {
    // Without this row the budget of an earlier month would simply continue.
    const { error } = await supabase.from("monthly_finance_targets")
      .upsert({ ...key, amount_cents: noLimitCents }, { onConflict: "user_id,month,category" });

    if (error) redirect(path + "&status=failed", RedirectType.replace);
  } else {
    const amount = intent === "remove" ? defaultSavingsGoalCents
      : parseAmountCents(formData.get("amount"), { allowNegative: false });
    if (amount === null || amount <= 0 || amount >= noLimitCents) redirect(path + "&status=invalid", RedirectType.replace);

    const { error } = await supabase
      .from("monthly_finance_targets")
      .upsert({ ...key, amount_cents: amount }, { onConflict: "user_id,month,category" });

    if (error) redirect(path + "&status=failed", RedirectType.replace);
  }

  revalidatePath("/protected", "layout");
  revalidatePath("/protected/budgets");
  const status = intent === "pause" ? "savings-paused" : intent === "resume" ? "savings-resumed" : "saved";
  redirect(path + "&status=" + status, RedirectType.replace);
}
