"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/supabase/require-user";

export async function deleteTransaction(id: string) {
  const { supabase, user } = await requireUser();
  const confirmPath = "/protected/transactions/" + encodeURIComponent(id) + "/delete";
  const {data:row}=await supabase.from("transactions").select("id").eq("id",id).eq("user_id",user.id).is("transfer_id",null).maybeSingle();
  if(!row) redirect(confirmPath+"?status=delete-failed");
  const {error}=await supabase.rpc("tracker_batch",{p_ids:[id],p_action:"trash",p_value:""});
  if(error)redirect(confirmPath+"?status=delete-failed");
  const status="transaction-deleted";
  revalidatePath("/protected", "layout");
  redirect("/protected/transactions?status=" + status);
}
