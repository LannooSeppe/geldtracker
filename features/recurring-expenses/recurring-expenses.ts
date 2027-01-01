import { lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import type { createClient } from "@/lib/supabase/server";

export const defaultRecurringExpenseCategory = "Vaste kosten";

export type RecurringExpense = {
  id: string;
  description: string;
  category: string;
  amount_cents: number;
  due_day: number;
  starts_on: string;
  active: boolean;
  auto_booked_through: string;
};

export function recurringPaymentDate(month: string, dueDay: number) {
  const lastDay = Number(lastDayOfMonth(month).slice(-2));
  return month + "-" + String(Math.min(dueDay, lastDay)).padStart(2, "0");
}

export function nextRecurringDate(expense: RecurringExpense, today: string) {
  const currentMonth = today.slice(0, 7);
  const startMonth = expense.starts_on.slice(0, 7);
  const month = startMonth > currentMonth ? startMonth : currentMonth;
  const payment = recurringPaymentDate(month, expense.due_day);

  return payment < today
    ? recurringPaymentDate(shiftMonth(month, 1), expense.due_day)
    : payment;
}

export async function syncRecurringExpenses(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { error } = await supabase.rpc("book_due_recurring_expenses");
  if (error) console.error("Vaste kosten automatisch boeken", { code: error.code });
  return !error;
}

export async function getUnbookedExpenses(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string, today: string,
) {
  const month = today.slice(0, 7);
  const monthStart = month + "-01";
  const pending = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const [{ data: expenses }, { data: bookings }] = await Promise.all([
      supabase.from("recurring_expenses").select("id, description, amount_cents, due_day")
        .eq("user_id", userId).eq("active", true).lte("starts_on", monthStart)
        .lt("auto_booked_through", monthStart)
        .order("id").range(offset, offset + pageSize - 1),
      supabase.from("transactions").select("recurring_expense_id")
        .eq("user_id", userId).eq("recurring_expense_month", monthStart)
        .lte("transaction_date", today).order("id").range(offset, offset + pageSize - 1),
    ]);
    if (!expenses || !bookings) return null;
    pending.push({ expenses, bookings });
    if (expenses.length < pageSize && bookings.length < pageSize) break;
  }
  const bookedIds = new Set(pending.flatMap(({ bookings }) => bookings.map((row) => row.recurring_expense_id)));
  return pending.flatMap(({ expenses }) => expenses)
    .filter((expense) => !bookedIds.has(expense.id))
    .map((expense) => ({ ...expense, date: recurringPaymentDate(month, expense.due_day) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description, "nl-BE"));
}
