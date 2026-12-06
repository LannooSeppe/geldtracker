"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isManagedCategory } from "../category-management";
import { requireUser } from "./require-user";

export async function renameCategory(formData: FormData) {
  const { supabase, user } = await requireUser();
  const from = formData.get("from");
  const input = formData.get("to");
  const to = typeof input === "string" ? input.trim() : "";

  if (!isManagedCategory(from) || !isManagedCategory(to) || from === to ||
      formData.get("confirm") !== "yes") {
    redirect("/protected/categories?status=invalid");
  }

  const { count, error } = await supabase
    .from("transactions")
    .update({ category: to }, { count: "exact" })
    .eq("user_id", user.id)
    .eq("category", from)
    .is("transfer_id", null);

  if (error || count === null) redirect("/protected/categories?status=failed");
  if (count === 0) redirect("/protected/categories?status=unchanged");

  revalidatePath("/protected");
  revalidatePath("/protected/categories");
  redirect("/protected/categories?status=updated&count=" + count);
}
