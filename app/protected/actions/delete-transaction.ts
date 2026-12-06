"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { receiptPhotoExtension } from "../receipt-photo";
import { requireUser } from "./require-user";

export async function deleteTransaction(id: string) {
  const { supabase, user } = await requireUser();
  const confirmPath = "/protected/transactions/" + encodeURIComponent(id) + "/delete";
  const { data: receipt } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .is("transfer_id", null)
    .maybeSingle();

  const { data: deleted, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .is("transfer_id", null)
    .select("id")
    .maybeSingle();

  if (error || !deleted) redirect(confirmPath + "?status=delete-failed");

  let status = "transaction-deleted";
  const path = receipt?.receipt_path;
  if (typeof path === "string" && receiptPhotoExtension(path, user.id)) {
    const { data, error: storageError } = await supabase.storage
      .from("receipts")
      .remove([path]);
    if (storageError || !data?.length) status = "transaction-deleted-photo-remains";
  }

  revalidatePath("/protected");
  redirect("/protected?status=" + status + "#recente-transacties");
}
