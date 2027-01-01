"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/require-user";

export async function deleteTransfer(id: string) {
  const { supabase,user } = await requireUser();
  if (!z.guid().safeParse(id).success) notFound();

  const {data:row}=await supabase.from("transactions").select("id").eq("user_id",user.id).eq("transfer_id",id).eq("type","expense").maybeSingle();
  if(!row)notFound();
  const {error}=await supabase.rpc("tracker_batch",{p_ids:[row.id],p_action:"trash",p_value:""});
  if(error) {
    redirect("/protected/transfers/" + id + "/delete?status=delete-failed");
  }

  revalidatePath("/protected", "layout");
  redirect("/protected/transactions?status=transfer-deleted");
}
