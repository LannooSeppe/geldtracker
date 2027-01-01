"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { receiptItemRevision } from "./receipt-item-revision";
import { parsePurchaseItems, storedReceiptItemsSchema } from "./receipt-items";
import { withBack } from "@/features/transactions/transaction-params";
import { requireUser } from "@/lib/supabase/require-user";

export async function updateReceiptItems(id: string, revision: string, back: string, formData: FormData) {
  const { supabase, user } = await requireUser();
  if (!z.guid().safeParse(id).success) redirect("/protected/transactions", RedirectType.replace);
  const path = "/protected/transactions/" + encodeURIComponent(id) + "/receipt";
  const items = formData.has("receipt_items") ? parsePurchaseItems(formData.get("receipt_items")) : null;
  if (!items) redirect(withBack(path + "?status=invalid", back), RedirectType.replace);

  const { data: current, error: readError } = await supabase.from("transactions")
    .select("receipt_items").eq("id", id).eq("user_id", user.id).is("transfer_id", null).maybeSingle();
  if (readError || !current) redirect(withBack(path + "?status=failed", back), RedirectType.replace);
  if (!storedReceiptItemsSchema.safeParse(current.receipt_items ?? []).success ||
    receiptItemRevision(current.receipt_items) !== revision) redirect(withBack(path + "?status=stale", back), RedirectType.replace);

  const update = supabase.from("transactions").update({ receipt_items: items })
    .eq("id", id).eq("user_id", user.id).is("transfer_id", null);
  const guarded = current.receipt_items === null
    ? update.is("receipt_items", null)
    : update.eq("receipt_items", JSON.stringify(current.receipt_items));
  const { data, error } = await guarded.select("id").maybeSingle();
  if (error) redirect(withBack(path + "?status=failed", back), RedirectType.replace);
  if (!data) redirect(withBack(path + "?status=stale", back), RedirectType.replace);

  revalidatePath("/protected", "layout");
  revalidatePath(path);
  redirect(withBack(path + "?status=saved", back), RedirectType.replace);
}
