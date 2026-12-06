import type { createClient } from "@/lib/supabase/server";

export const defaultSavingsGoalCents = 50_000;

export function getSummaryPeriod(requestedMonth: unknown) {
  const currentMonth = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Brussels",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());

  const month =
    typeof requestedMonth === "string" &&
    /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) &&
    requestedMonth <= currentMonth
      ? requestedMonth
      : currentMonth;

  return { currentMonth, month };
}

export async function getMonthlyTargets(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  month: string,
) {
  const { data, error } = await supabase
    .from("monthly_finance_targets")
    .select("category, amount_cents")
    .eq("user_id", userId)
    .eq("month", month + "-01")
    .order("category");

  const categoryBudgets = new Map<string, number>();
  let savingsGoalCents = defaultSavingsGoalCents;

  for (const target of data ?? []) {
    if (target.category === "") savingsGoalCents = target.amount_cents;
    else categoryBudgets.set(target.category, target.amount_cents);
  }

  return { categoryBudgets, savingsGoalCents, targetsError: Boolean(error) };
}

export function budgetStatus(spentCents: number, budgetCents: number) {
  if (spentCents > budgetCents) return "over";
  if (spentCents === budgetCents) return "reached";
  if (spentCents * 5 >= budgetCents * 4) return "near";
  return "under";
}
