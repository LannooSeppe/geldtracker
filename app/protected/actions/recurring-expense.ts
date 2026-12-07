"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { brusselsDate, isCalendarMonth, lastDayOfMonth } from "../monthly-calendar";
import { parseSavedLabel } from "../saved-labels";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

const path = "/protected/recurring-expenses";

export async function saveRecurringExpense(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = formData.get("id");
  const input = formData.get("description");
  const description = typeof input === "string" ? input.trim() : "";
  const month = formData.get("start_month");
  const day = formData.get("due_day");
  const dueDay = typeof day === "string" && /^\d{1,2}$/.test(day) ? Number(day) : 0;
  const amount = parseAmountCents(formData.get("amount"), { allowNegative: false });

  if (
    (id !== null && !z.guid().safeParse(id).success) ||
    !description || description.length > 200 ||
    !isCalendarMonth(month) || dueDay < 1 || dueDay > 31 ||
    amount === null || amount <= 0
  ) {
    redirect(path + "?status=invalid");
  }

  const values = {
    description,
    amount_cents: amount,
    starts_on: month + "-01",
    due_day: dueDay,
  };

  if (typeof id === "string") {
    const { data, error } = await supabase
      .from("recurring_expenses")
      .update(values)
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error || !data) redirect(path + "?status=failed");
  } else {
    const { error } = await supabase
      .from("recurring_expenses")
      .insert({ ...values, user_id: user.id });

    if (error) redirect(path + "?status=failed");
  }

  revalidatePath(path);
  redirect(path + "?status=saved");
}

export async function setRecurringExpenseActive(id: string, active: boolean) {
  const { supabase, user } = await requireUser();
  if (!z.guid().safeParse(id).success || typeof active !== "boolean") {
    redirect(path + "?status=invalid");
  }

  const { data, error } = await supabase
    .from("recurring_expenses")
    .update({ active })
    .eq("user_id", user.id)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) redirect(path + "?status=failed");

  revalidatePath(path);
  redirect(path + "?status=saved");
}

export async function bookRecurringExpense(id: string, month: string, formData: FormData) {
  const { supabase, user } = await requireUser();
  const today = brusselsDate();
  const accountId = formData.get("account_id");
  const category = parseSavedLabel(formData.get("category"));
  const date = formData.get("date");

  if (!z.guid().safeParse(id).success || !z.guid().safeParse(accountId).success ||
    month !== today.slice(0, 7) || !category || typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < month + "-01" ||
    date > lastDayOfMonth(month) || date > today) {
    redirect(path + "?status=booking-invalid");
  }

  const [{ data: expense, error: expenseError }, { data: account, error: accountError }] = await Promise.all([
    supabase.from("recurring_expenses")
      .select("description, amount_cents")
      .eq("user_id", user.id)
      .eq("id", id)
      .eq("active", true)
      .lte("starts_on", month + "-01")
      .maybeSingle(),
    supabase.from("accounts")
      .select("id")
      .eq("user_id", user.id)
      .eq("id", accountId)
      .maybeSingle(),
  ]);
  if (expenseError || accountError || !expense || !account) {
    redirect(path + "?status=booking-failed");
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    account_id: account.id,
    type: "expense",
    description: expense.description,
    amount_cents: expense.amount_cents,
    category,
    transaction_date: date,
    recurring_expense_id: id,
    recurring_expense_month: month + "-01",
  });
  if (error?.code === "23505") redirect(path + "?status=already-booked");
  if (error) redirect(path + "?status=booking-failed");

  revalidatePath("/protected");
  revalidatePath(path);
  redirect(path + "?status=booked");
}
