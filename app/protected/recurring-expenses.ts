import { lastDayOfMonth, shiftMonth } from "./monthly-calendar";

export type RecurringExpense = {
  id: string;
  description: string;
  amount_cents: number;
  due_day: number;
  starts_on: string;
  active: boolean;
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
