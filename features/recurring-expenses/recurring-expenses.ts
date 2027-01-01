import { lastDayOfMonth } from "@/lib/monthly-calendar";
import type { createClient } from "@/lib/supabase/server";
import { addDays, paymentDates, type Schedule } from "./schedule";

export const defaultRecurringExpenseCategory = "Vaste kosten";

export type RecurringExpense = Schedule & {
  id: string;
  description: string;
  category: string;
  amount_cents: number;
  active: boolean;
  auto_booked_through: string;
};

export function nextRecurringDate(expense: Schedule, today: string) {
  const from = expense.starts_on > today ? expense.starts_on : today;
  return paymentDates(expense, from, addDays(from, 400))[0] ?? null;
}

export async function syncRecurringExpenses(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { error } = await supabase.rpc("book_due_recurring_expenses");
  if (error) console.error("Vaste kosten automatisch boeken", { code: error.code });
  return !error;
}

export async function getUnbookedExpenses(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string, today: string,
) {
  const monthStart = today.slice(0, 7) + "-01";
  const monthEnd = lastDayOfMonth(today.slice(0, 7));
  const pending = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const [{ data: expenses }, { data: bookings }] = await Promise.all([
      supabase.from("recurring_expenses").select("id, description, amount_cents, due_day, starts_on, period, auto_booked_through")
        .eq("user_id", userId).eq("active", true).lte("starts_on", monthStart)
        .order("id").range(offset, offset + pageSize - 1),
      supabase.from("transactions").select("recurring_expense_id, recurring_expense_month")
        .eq("user_id", userId).gte("recurring_expense_month", monthStart).lte("recurring_expense_month", monthEnd)
        .lte("transaction_date", today).order("id").range(offset, offset + pageSize - 1),
    ]);
    if (!expenses || !bookings) return null;
    pending.push({ expenses, bookings });
    if (expenses.length < pageSize && bookings.length < pageSize) break;
  }
  // A weekly booking is known by its own date, the others by the first day of the month.
  const booked = new Set(pending.flatMap(({ bookings }) => bookings.map((row) => row.recurring_expense_id + row.recurring_expense_month)));
  return pending.flatMap(({ expenses }) => expenses)
    .flatMap((expense) => paymentDates(expense, monthStart, monthEnd).flatMap((date) => {
      const slot = expense.period === "week" ? date : monthStart;
      return slot <= expense.auto_booked_through || booked.has(expense.id + slot) ? [] : [{ ...expense, date }];
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description, "nl-BE"));
}
