"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isCalendarMonth } from "../monthly-calendar";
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
