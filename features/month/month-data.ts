import { getMonthlyTargets, getSummaryPeriod } from "@/features/budgets/monthly-targets";
import { batchSize, tracker, type Tracker } from "@/features/dashboard/tracker-context";
import { getUnbookedExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { isCalendarMonth, lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import { buildCalendar, recordTransfer, type CalendarBooking, type TransferRoutes } from "./calendar-data";
import { allocateExpenseCategories } from "./expense-breakdown";
import type { PreviousMonth } from "./month-comparison";

async function readMonth({ supabase, user, savingsIds }: Tracker, month: string, detailed: boolean) {
  const totals: PreviousMonth = { month, income: 0, expenses: 0, categoryExpenses: new Map() };
  const bookings: CalendarBooking[] = [];
  const routes: TransferRoutes = new Map();
  const fixed: { id: string; date: string; description: string; amount_cents: number }[] = [];
  let savings = 0;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase.from("transactions")
      .select("id, account_id, type, amount_cents, transaction_date, transfer_id, category, receipt_items, description, receipt_path, recurring_expense_id")
      .eq("user_id", user.id).gte("transaction_date", month + "-01").lte("transaction_date", lastDayOfMonth(month))
      .order("transaction_date").order("id").range(offset, offset + batchSize - 1);
    if (error || !data) return null;
    for (const row of data) {
      const category = row.category?.trim() ? row.category : null;
      const allocations = row.type === "expense" && !row.transfer_id
        ? allocateExpenseCategories(row.amount_cents, category, row.receipt_items) : [];
      if (row.transfer_id) {
        if (!detailed) continue;
        recordTransfer(routes, row);
        if (savingsIds.has(row.account_id)) savings += row.type === "income" ? row.amount_cents : -row.amount_cents;
        if (row.type === "income") continue;
      } else if (row.type === "income") {
        totals.income += row.amount_cents;
      } else {
        totals.expenses += row.amount_cents;
        for (const part of allocations) {
          const amounts = totals.categoryExpenses.get(part.category) ?? { bookedCents: 0, receiptCents: 0 };
          amounts[part.source] += part.amountCents;
          totals.categoryExpenses.set(part.category, amounts);
        }
        if (detailed && row.recurring_expense_id) {
          fixed.push({ id: row.recurring_expense_id, date: row.transaction_date, description: row.description, amount_cents: row.amount_cents });
        }
      }
      if (detailed) bookings.push({
        id: row.id, account_id: row.account_id, type: row.type, amount_cents: row.amount_cents,
        transaction_date: row.transaction_date, transfer_id: row.transfer_id, description: row.description,
        hasReceipt: Boolean(row.receipt_path || row.receipt_items?.length),
        labels: allocations.length ? [...new Set(allocations.map((item) => item.category ?? "Zonder label"))] : [category ?? "Zonder label"],
      });
    }
    if (data.length < batchSize) break;
  }
  return { totals, bookings, routes, savings, fixed };
}

export async function getMonthData(requestedMonth?: string, compare?: string) {
  const context = await tracker();
  const { today, supabase, user, accountNames, savedLabels, recurringSyncOk } = context;
  const { month, currentMonth } = getSummaryPeriod(requestedMonth, today);
  const comparison = isCalendarMonth(compare) && compare <= currentMonth && compare !== month
    ? compare : month > "0001-01" ? shiftMonth(month, -1) : null;
  const [selected, previous, targets, planned] = await Promise.all([
    readMonth(context, month, true),
    comparison ? readMonth(context, comparison, false) : null,
    getMonthlyTargets(supabase, user.id, month),
    month === currentMonth ? getUnbookedExpenses(supabase, user.id, today) : [],
  ]);
  return {
    today, month, currentMonth, ...targets, recurringSyncOk,
    calendar: selected ? buildCalendar(selected.bookings, selected.routes, accountNames, savedLabels ?? []) : {},
    hasError: Boolean(context.error) || !selected,
    comparisonError: Boolean(comparison && !previous),
    previous: previous?.totals ?? null,
    income: selected?.totals.income ?? 0, expenses: selected?.totals.expenses ?? 0,
    expenseCategories: selected?.totals.categoryExpenses ?? new Map(),
    savings: selected?.savings ?? 0, hasSavingsAccount: context.savingsIds.size > 0,
    fixed: selected?.fixed ?? [], planned, savedLabels: savedLabels ?? [],
  };
}
