"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./require-user";

export async function deleteTransfer(id: string) {
  const { supabase } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();

  const { data: deleted, error } = await supabase.rpc("delete_transfer", {
    p_transfer_id: id,
  });

  if (error || deleted !== true) {
    redirect("/protected/transfers/" + id + "/delete?status=delete-failed");
  }

  revalidatePath("/protected", "layout");
  redirect("/protected/transactions?status=transfer-deleted");
}
