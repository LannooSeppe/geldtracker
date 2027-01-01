"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { brusselsDate, lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import { defaultRecurringExpenseCategory, recurringPaymentDate, syncRecurringExpenses } from "./recurring-expenses";
import { parseSavedLabel } from "@/features/labels/saved-labels";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

const path = "/protected/recurring-expenses";

export async function saveRecurringExpense(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = formData.get("id");
  const input = formData.get("description");
  const description = typeof input === "string" ? input.trim() : "";
  const firstDate = z.iso.date().refine((date) => !date.startsWith("0000")).safeParse(formData.get("first_date"));
  const amount = parseAmountCents(formData.get("amount"), { allowNegative: false });
  const category = parseSavedLabel(formData.get("category") ?? defaultRecurringExpenseCategory);

  if (
    (id !== null && !z.guid().safeParse(id).success) ||
    !description || description.length > 200 ||
    !firstDate.success || !category ||
    amount === null || amount <= 0
  ) {
    redirect(path + "?status=invalid", RedirectType.replace);
  }

  const month = firstDate.data.slice(0, 7);
  const values = {
    description,
    category,
    amount_cents: amount,
    starts_on: month + "-01",
    due_day: Number(firstDate.data.slice(-2)),
  };

  if (typeof id === "string") {
    if (!await syncRecurringExpenses(supabase)) redirect(path + "?status=failed", RedirectType.replace);
    const { data: previous, error: previousError } = await supabase.from("recurring_expenses")
      .select("starts_on, due_day").eq("user_id", user.id).eq("id", id).maybeSingle();
    if (previousError || !previous) redirect(path + "?status=failed", RedirectType.replace);
    if (firstDate.data === recurringPaymentDate(previous.starts_on.slice(0, 7), previous.due_day)) {
      values.due_day = previous.due_day;
    }

    const { data, error } = await supabase
      .from("recurring_expenses")
      .update(values)
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error || !data) redirect(path + "?status=failed", RedirectType.replace);
  } else {
    const { error } = await supabase
      .from("recurring_expenses")
      .insert({ ...values, user_id: user.id });

    if (error) redirect(path + "?status=failed", RedirectType.replace);
  }

  revalidatePath("/protected", "layout");
  revalidatePath(path);
  redirect(path + "?status=saved", RedirectType.replace);
}

export async function setRecurringExpenseActive(id: string, active: boolean) {
  const { supabase, user } = await requireUser();
  if (!z.guid().safeParse(id).success || typeof active !== "boolean") {
    redirect(path + "?status=invalid", RedirectType.replace);
  }

  if (!await syncRecurringExpenses(supabase)) redirect(path + "?status=failed", RedirectType.replace);
  const previousMonth = shiftMonth(brusselsDate().slice(0, 7), -1) + "-01";
  if (active) {
    const { error } = await supabase.from("recurring_expenses")
      .update({ auto_booked_through: previousMonth })
      .eq("user_id", user.id).eq("id", id).eq("active", false)
      .lt("auto_booked_through", previousMonth);
    if (error) redirect(path + "?status=failed", RedirectType.replace);
  }

  const { data, error } = await supabase
    .from("recurring_expenses")
    .update({ active })
    .eq("user_id", user.id)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) redirect(path + "?status=failed", RedirectType.replace);

  revalidatePath("/protected", "layout");
  revalidatePath(path);
  redirect(path + "?status=" + (active ? "recurring-resumed" : "recurring-paused"), RedirectType.replace);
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
    redirect(path + "?status=booking-invalid", RedirectType.replace);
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
      .is("archived_at", null)
      .maybeSingle(),
  ]);
  if (expenseError || accountError || !expense || !account) {
    redirect(path + "?status=booking-failed", RedirectType.replace);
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
  if (error?.code === "23505") redirect(path + "?status=already-booked", RedirectType.replace);
  if (error) redirect(path + "?status=booking-failed", RedirectType.replace);

  revalidatePath("/protected", "layout");
  revalidatePath(path);
  redirect(path + "?status=booked", RedirectType.replace);
}
