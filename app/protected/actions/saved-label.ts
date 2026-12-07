"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLabelColor, isLabelIcon } from "../label-style";
import { parseSavedLabel } from "../saved-labels";
import { requireUser } from "./require-user";

export async function manageSavedLabel(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = parseSavedLabel(formData.get("name"));
  const intent = formData.get("intent");
  const path = "/protected/categories?status=";
  if (!name || (intent !== "save" && intent !== "remove")) redirect(path + "label-invalid");

  const color = formData.get("color");
  const icon = formData.get("icon");
  if (intent === "save" && (!isLabelColor(color) || !isLabelIcon(icon))) redirect(path + "label-invalid");

  const { error } = await supabase.from("saved_labels").upsert({
    user_id: user.id,
    name,
    active: intent === "save",
    ...(intent === "save" ? { color, icon } : {}),
  });

  if (error) redirect(path + "label-failed");
  revalidatePath("/protected", "layout");
  redirect(path + (intent === "save" ? "label-saved" : "label-removed"));
}
