"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { brusselsDate } from "../monthly-calendar";
import { parseSavedLabel } from "../saved-labels";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

const uuid = z.guid();
const calendarDate = z.iso.date().refine((date) => !date.startsWith("0000"));

function finish(status: string): never {
  revalidatePath("/protected");
  redirect("/protected?status=" + encodeURIComponent(status) + "#terugbetalingen");
}

export async function saveRepayment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const rawId = formData.get("id");
  const id = rawId === null ? null : uuid.safeParse(rawId);
  const recipient = String(formData.get("recipient") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = parseAmountCents(formData.get("amount"), { allowNegative: false });
  const due = calendarDate.safeParse(formData.get("due"));

  if (id?.success === false || !recipient || recipient.length > 100 || description.length > 200 ||
    amount === null || amount <= 0 || !due.success) finish("repayment-invalid");

  const values = { recipient, description, amount_cents: amount, due_on: due.data };
  if (id?.success) {
    const { data, error } = await supabase.from("repayments").update(values)
      .eq("user_id", user.id).eq("id", id.data).is("transaction_id", null).select("id").maybeSingle();
    if (error || !data) finish("repayment-unavailable");
  } else {
    const { error } = await supabase.from("repayments").insert({ ...values, user_id: user.id });
    if (error) finish("repayment-failed");
  }
  finish("repayment-saved");
}

export async function removeRepayment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success || formData.get("confirm") !== "yes") finish("repayment-invalid");
  const { data, error } = await supabase.from("repayments").delete()
    .eq("user_id", user.id).eq("id", id.data).is("transaction_id", null).select("id").maybeSingle();
  finish(error || !data ? "repayment-unavailable" : "repayment-removed");
}

export async function bookRepayment(formData: FormData) {
  const { supabase } = await requireUser();
  const id = uuid.safeParse(formData.get("id"));
  const account = uuid.safeParse(formData.get("account"));
  const paidOn = calendarDate.safeParse(formData.get("paid"));
  const category = parseSavedLabel(formData.get("category"));
  if (!id.success || !account.success || !paidOn.success || paidOn.data > brusselsDate() || !category) {
    finish("repayment-invalid");
  }

  const { data, error } = await supabase.rpc("book_repayment", {
    p_id: id.data, p_account_id: account.data, p_paid_on: paidOn.data, p_category: category,
  });
  finish(error || typeof data !== "string" ? "repayment-failed" : data);
}
