"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { brusselsDate } from "@/lib/monthly-calendar";
import type { RepaymentDirection } from "./repayments";
import { parseSavedLabel } from "@/features/labels/saved-labels";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

const uuid = z.guid();
const calendarDate = z.iso.date().refine((date) => !date.startsWith("0000"));

function finish(status: string, direction: RepaymentDirection): never {
  revalidatePath("/protected", "layout");
  const params = new URLSearchParams({
    status: direction === "to_receive" ? status.replace(/^repayment-/, "receivable-") : status,
  });
  if (direction === "to_receive") params.set("repaymentView", "receive");
  redirect("/protected/planning/repayments?" + params.toString() + "#terugbetalingen");
}

function getDirection(formData: FormData): RepaymentDirection {
  const direction = formData.get("direction") ?? "to_pay";
  if (direction !== "to_pay" && direction !== "to_receive") finish("repayment-invalid", "to_pay");
  return direction;
}

export async function saveRepayment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const direction = getDirection(formData);
  const rawId = formData.get("id");
  const id = rawId === null ? null : uuid.safeParse(rawId);
  const recipient = String(formData.get("recipient") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = parseAmountCents(formData.get("amount"), { allowNegative: false });
  const rawDue = formData.get("due");
  const due = direction === "to_receive" && (rawDue === "" || rawDue === null)
    ? null
    : calendarDate.safeParse(rawDue);

  if (id?.success === false || !recipient || recipient.length > 100 || description.length > 200 ||
    amount === null || amount <= 0 || due?.success === false) finish("repayment-invalid", direction);

  const values = { recipient, description, amount_cents: amount, due_on: due?.data ?? null };
  if (id?.success) {
    const { data, error } = await supabase.from("repayments").update(values)
      .eq("user_id", user.id).eq("id", id.data).eq("direction", direction)
      .is("transaction_id", null).select("id").maybeSingle();
    if (error || !data) finish("repayment-unavailable", direction);
  } else {
    const { error } = await supabase.from("repayments").insert({ ...values, user_id: user.id, direction });
    if (error) finish("repayment-failed", direction);
  }
  finish("repayment-saved", direction);
}

export async function removeRepayment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const direction = getDirection(formData);
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success || formData.get("confirm") !== "yes") finish("repayment-invalid", direction);
  const { data, error } = await supabase.from("repayments").delete()
    .eq("user_id", user.id).eq("id", id.data).eq("direction", direction)
    .is("transaction_id", null).select("id").maybeSingle();
  finish(error || !data ? "repayment-unavailable" : "repayment-removed", direction);
}

export async function bookRepayment(formData: FormData) {
  const { supabase } = await requireUser();
  const direction = getDirection(formData);
  const id = uuid.safeParse(formData.get("id"));
  const account = uuid.safeParse(formData.get("account"));
  const paidOn = calendarDate.safeParse(formData.get("paid"));
  const category = parseSavedLabel(formData.get("category"));
  if (!id.success || !account.success || !paidOn.success || paidOn.data > brusselsDate() || !category) {
    finish("repayment-invalid", direction);
  }

  const { data, error } = await supabase.rpc("book_repayment", {
    p_id: id.data, p_account_id: account.data, p_paid_on: paidOn.data, p_category: category, p_direction: direction,
  });
  finish(error || typeof data !== "string" ? "repayment-failed" : data, direction);
}
