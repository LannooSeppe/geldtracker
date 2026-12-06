"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

const purchaseItemsSchema = z.array(
  z.object({
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().min(1).max(100),
    quantity: z.string().trim().regex(/^(?:\d{1,6}(?:[,.]\d{1,3})?)?$/),
    amount: z.string().trim().regex(/^(?:-?\d{1,12}(?:[,.]\d{1,2})?)?$/),
  }),
).max(200);

function parsePurchaseItems(value: FormDataEntryValue | null) {
  if (value === null) return [];

  try {
    const raw: unknown = JSON.parse(String(value));
    const result = purchaseItemsSchema.safeParse(raw);
    if (!result.success) return null;

    return result.data.map((item) => ({
      name: item.name,
      category: item.category,
      quantity: item.quantity ? Number(item.quantity.replace(",", ".")) : null,
      lineTotalCents: item.amount
        ? Math.round(Number(item.amount.replace(",", ".")) * 100)
        : null,
    }));
  } catch {
    return null;
  }
}

export async function addTransaction(formData: FormData) {
  const { supabase, user } = await requireUser();

  const accountId = String(formData.get("account_id") ?? "");
  const type = formData.get("type");
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const cents = parseAmountCents(formData.get("amount"), {
    allowNegative: false,
  });

  if (
    !accountId ||
    (type !== "expense" && type !== "income") ||
    !description ||
    !category ||
    !date ||
    cents === null ||
    cents <= 0
  ) {
    redirect("/protected?status=transaction-invalid");
  }

  const receipts = formData
    .getAll("receipt")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (receipts.length > 1) {
    redirect("/protected?status=receipt-multiple");
  }

  const merchant = String(formData.get("merchant") ?? "").trim();
  const receiptItems = parsePurchaseItems(formData.get("receipt_items"));

  if (merchant.length > 200 || receiptItems === null) {
    redirect("/protected?status=receipt-items-invalid");
  }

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
      redirect("/protected?status=receipt-invalid");
    }

    receiptPath = `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(receiptPath, receipt, { contentType: receipt.type });

    if (uploadError) redirect("/protected?status=receipt-failed");
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    account_id: accountId,
    type,
    description,
    category,
    transaction_date: date,
    amount_cents: cents,
    receipt_path: receiptPath,
    merchant: merchant || null,
    receipt_items: receiptItems,
  });

  if (error) {
    if (receiptPath) {
      await supabase.storage.from("receipts").remove([receiptPath]);
    }

    redirect("/protected?status=transaction-failed");
  }

  revalidatePath("/protected");
  redirect("/protected?status=transaction-added");
}
