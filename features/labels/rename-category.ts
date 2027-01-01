"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { isManagedCategory } from "./category-management";
import { requireUser } from "@/lib/supabase/require-user";

export async function renameCategory(formData: FormData) {
  const { supabase, user } = await requireUser();
  const from = formData.get("from");
  const input = formData.get("to");
  const to = typeof input === "string" ? input.trim() : "";

  if (!isManagedCategory(from) || !isManagedCategory(to) || from === to ||
      formData.get("confirm") !== "yes") {
    redirect("/protected/categories?status=invalid", RedirectType.replace);
  }

  const { count, error } = await supabase
    .from("transactions")
    .update({ category: to }, { count: "exact" })
    .eq("user_id", user.id)
    .eq("category", from)
    .is("transfer_id", null);

  if (error || count === null) redirect("/protected/categories?status=failed", RedirectType.replace);
  if (count === 0) redirect("/protected/categories?status=unchanged", RedirectType.replace);

  revalidatePath("/protected", "layout");
  revalidatePath("/protected/categories");
  redirect("/protected/categories?status=updated&count=" + count, RedirectType.replace);
}
