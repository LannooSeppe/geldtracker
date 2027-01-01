"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parsePurchaseItems } from "@/features/receipts/receipt-items";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { requireUser } from "@/lib/supabase/require-user";

export async function addTransaction(formData: FormData) {
  return saveTransaction(formData, "/protected?status=");
}

export async function addQuickTransaction(formData: FormData) {
  return saveTransaction(formData, "/protected/quick?status=");
}

export async function addQuickIncome(formData: FormData) {
  return saveTransaction(formData, "/protected/quick?entry=income&status=");
}

export async function addQuickReceiptTransaction(formData: FormData) {
  return saveTransaction(formData, "/protected/quick?entry=receipt&status=");
}

async function saveTransaction(formData: FormData, statusPath: string) {
  const { supabase, user } = await requireUser();

  const accountId = String(formData.get("account_id") ?? "");
  const type = formData.get("type");
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const cents = parseAmountCents(formData.get("amount"), {
    allowNegative: false,
  });

  if (!z.guid().safeParse(accountId).success) redirect(statusPath + "transaction-account");

  if (
    (type !== "expense" && type !== "income") ||
    !category ||
    !z.iso.date().safeParse(date).success || date.startsWith("0000") ||
    cents === null ||
    cents <= 0
  ) {
    redirect(statusPath + "transaction-invalid");
  }

  const receipts = formData
    .getAll("receipt")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (receipts.length > 1) {
    redirect(statusPath + "receipt-multiple");
  }

  const merchant = String(formData.get("merchant") ?? "").trim();
  const receiptItems = parsePurchaseItems(formData.get("receipt_items"));

  if (merchant.length > 200 || receiptItems === null) {
    redirect(statusPath + "receipt-items-invalid");
  }

  const { data: account, error: accountError } = await supabase.from("accounts")
    .select("id").eq("id", accountId).eq("user_id", user.id).is("archived_at", null).maybeSingle();
  if (accountError) redirect(statusPath + "transaction-failed");
  if (!account) redirect(statusPath + "transaction-account");

  const receipt = formData.get("keep_receipt") === "yes" ? receipts[0] : undefined;
  let receiptPath: string | null = null;

  if (receipt instanceof File && receipt.size > 0) {
    const extensions = new Map([
      ["image/jpeg", "jpg"],
      ["image/png", "png"],
      ["image/webp", "webp"],
    ]);
    const extension = extensions.get(receipt.type);

    if (!extension || receipt.size > 3 * 1024 * 1024) {
      redirect(statusPath + "receipt-invalid");
    }

    receiptPath = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(receiptPath, receipt, { contentType: receipt.type });

    if (uploadError) redirect(statusPath + "receipt-failed");
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    account_id: accountId,
    type,
    description: description || merchant || category,
    category,
    transaction_date: date,
    amount_cents: cents,
    ...(receiptPath ? { receipt_path: receiptPath } : {}),
    ...(formData.get("receipt_scanned") === "yes" ? { receipt_scanned: true } : {}),
    merchant: merchant || null,
    receipt_items: receiptItems,
  });

  if (error) {
    console.error("Transactie opslaan", { code: error.code });
    if (receiptPath) {
      await supabase.storage.from("receipts").remove([receiptPath]);
    }

    redirect(statusPath + "transaction-failed");
  }

  revalidatePath("/protected", "layout");
  redirect(statusPath + "transaction-added");
}
