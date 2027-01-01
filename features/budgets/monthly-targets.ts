import type { createClient } from "@/lib/supabase/server";
import { activeTargets } from "./carry-over";
import { brusselsDate, isCalendarMonth } from "@/lib/monthly-calendar";

export const defaultSavingsGoalCents = 50_000;

export function getSummaryPeriod(requestedMonth: unknown, today = brusselsDate()) {
  const currentMonth = today.slice(0, 7);

  const month =
    isCalendarMonth(requestedMonth) && requestedMonth <= currentMonth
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
    .select("month, category, amount_cents, savings_paused")
    .eq("user_id", userId)
    .lte("month", month + "-01")
    .order("month", { ascending: false });
  const { budgets, goalCents, paused } = activeTargets(data ?? [], month);

  return {
    categoryBudgets: budgets, savingsGoalCents: goalCents ?? defaultSavingsGoalCents,
    savingsPaused: paused, targetsError: Boolean(error),
  };
}

export function budgetStatus(spentCents: number, budgetCents: number) {
  if (spentCents > budgetCents) return "over";
  if (spentCents === budgetCents) return "reached";
  if (spentCents * 5 >= budgetCents * 4) return "near";
  return "under";
}
