"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parsePurchaseItems } from "@/features/receipts/receipt-items";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { transactionsHref, withBack } from "@/features/transactions/transaction-params";
import { requireUser } from "@/lib/supabase/require-user";

const transactionDate = z.iso.date().refine((date) => !date.startsWith("0000"));

export async function updateTransaction(id: string, formData: FormData) {
  const { supabase, user } = await requireUser();
  const editPath = "/protected/transactions/" + encodeURIComponent(id) + "/edit";
  const back = formData.get("back");
  const failed = (status: string) => withBack(editPath + "?status=" + status, back);
  const accountId = String(formData.get("account_id") ?? "");
  const type = formData.get("type");
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const merchant = String(formData.get("merchant") ?? "").trim();
  const date = transactionDate.safeParse(formData.get("date"));
  const cents = parseAmountCents(formData.get("amount"), { allowNegative: false });

  if (
    !accountId ||
    (type !== "expense" && type !== "income") ||
    !category ||
    merchant.length > 200 ||
    !date.success ||
    cents === null ||
    cents <= 0
  ) {
    redirect(failed("invalid"));
  }

  const receiptItems = formData.has("receipt_items")
    ? parsePurchaseItems(formData.get("receipt_items"))
    : undefined;
  if (receiptItems === null) redirect(failed("receipt-items-invalid"));

  const { data: account, error: accountError } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (accountError) redirect(failed("failed"));
  if (!account) redirect(failed("invalid"));

  const { data, error } = await supabase
    .from("transactions")
    .update({
      account_id: account.id,
      type,
      description: description || merchant || category,
      category,
      ...(formData.has("merchant") ? { merchant: merchant || null } : {}),
      transaction_date: date.data,
      amount_cents: cents,
      ...(receiptItems === undefined ? {} : { receipt_items: receiptItems }),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .is("transfer_id", null)
    .select("id")
    .maybeSingle();

  if (error) redirect(failed("failed"));
  if (!data) redirect(transactionsHref(back, "transaction-unavailable"));

  revalidatePath("/protected", "layout");
  redirect(transactionsHref(back, "transaction-updated"));
}
