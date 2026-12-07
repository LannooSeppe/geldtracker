"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCustomLabelColor, isLabelColor, isLabelIcon } from "../label-style";
import { getSavedLabels, parseSavedLabel } from "../saved-labels";
import { requireUser } from "./require-user";

export async function manageSavedLabel(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = parseSavedLabel(formData.get("name"));
  const intent = formData.get("intent");
  const path = "/protected/categories?status=";
  if (!name || (intent !== "save" && intent !== "remove")) redirect(path + "label-invalid");

  const color = formData.get("color");
  const icon = formData.get("icon");
  if (intent === "save" && ((!isLabelColor(color) && !isCustomLabelColor(color)) || !isLabelIcon(icon))) redirect(path + "label-invalid");
  const requestedParent = formData.get("parent");
  let parentName: string | null = null;
  if (intent === "save" && requestedParent) {
    const labels = await getSavedLabels(supabase, user.id);
    if (!labels) redirect(path + "label-failed");
    const parent = labels.find((label) => label.name === requestedParent && !label.parentName);
    if (!parent || parent.name.toLocaleLowerCase("nl-BE") === name.toLocaleLowerCase("nl-BE") ||
      labels.some((label) => label.parentName === name)) redirect(path + "label-parent-invalid");
    parentName = parent.name;
  }

  const { error } = await supabase.from("saved_labels").upsert({
    user_id: user.id,
    name,
    active: intent === "save",
    ...(intent === "save" ? { color, icon, parent_name: parentName, parent_is_custom: true } : {}),
  });

  if (error) redirect(path + "label-failed");
  revalidatePath("/protected", "layout");
  redirect(path + (intent === "save" ? "label-saved" : "label-removed"));
}

export async function saveLabelColor(color: string) {
  if (!isCustomLabelColor(color)) return false;
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("saved_label_colors")
    .upsert({ user_id: user.id, color }, { onConflict: "user_id,color", ignoreDuplicates: true });
  return !error;
}
