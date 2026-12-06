"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function addAccount(formData: FormData) {

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const name = String(formData.get("name") ?? "").trim();
  const type = formData.get("type");
  const balance = String(formData.get("balance") ?? "").trim();

  // Accepteert bijvoorbeeld 1500, 1500,50 en -25,50.
  const amount = /^(-?)(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(balance);

  if (!name || (type !== "checking" && type !== "savings") || !amount) {
    redirect("/protected?status=invalid");
  }

  const [, sign, euros, cents = ""] = amount;
  const openingBalanceCents =
    (Number(euros) * 100 + Number(cents.padEnd(2, "0"))) *
    (sign === "-" ? -1 : 1);

  const { error } = await supabase.from("accounts").insert({
    name,
    type,
    opening_balance_cents: openingBalanceCents,
  });

  if (error) redirect("/protected?status=failed");

  revalidatePath("/protected");
  redirect("/protected?status=added");
}



export async function addTransaction(formData: FormData) {

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const accountId = String(formData.get("account_id") ?? "");
  const type = formData.get("type");
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const amount = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(
    String(formData.get("amount") ?? "").trim(),
  );

  if (
    !accountId ||
    (type !== "expense" && type !== "income") ||
    !description ||
    !category ||
    !date ||
    !amount
  ) {
    redirect("/protected?status=transaction-invalid");
  }

  const cents = Number(amount[1]) * 100 + Number((amount[2] ?? "").padEnd(2, "0"));

  if (cents === 0) redirect("/protected?status=transaction-invalid");

  const receipts = formData
    .getAll("receipt")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (receipts.length > 1) {
    redirect("/protected?status=receipt-multiple");
  }

  const receipt = receipts[0];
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

export async function addTransfer(formData: FormData) {

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const fromAccount = String(formData.get("from_account") ?? "");
  const toAccount = String(formData.get("to_account") ?? "");
  const date = String(formData.get("date") ?? "");
  const amount = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(
    String(formData.get("amount") ?? "").trim(),
  );

  if (!fromAccount || !toAccount || fromAccount === toAccount || !date || !amount) {
    redirect("/protected?status=transfer-invalid");
  }

  const cents = Number(amount[1]) * 100 + Number((amount[2] ?? "").padEnd(2, "0"));

  if (cents === 0) redirect("/protected?status=transfer-invalid");

  const { error } = await supabase.rpc("transfer_between_accounts", {
    p_from_account: fromAccount,
    p_to_account: toAccount,
    p_amount_cents: cents,
    p_date: date,
  });

  if (error) redirect("/protected?status=transfer-failed");

  revalidatePath("/protected");
  redirect("/protected?status=transfer-added");
}

