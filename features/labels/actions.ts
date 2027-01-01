"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { reorderLabels, type LabelMove } from "./label-order";
import { isCustomLabelColor, isLabelColor, isLabelIcon, labelGroups } from "./label-style";
import { getSavedLabels, parseSavedLabel } from "./saved-labels";
import { requireUser } from "@/lib/supabase/require-user";

export async function manageSavedLabel(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = parseSavedLabel(formData.get("name"));
  const intent = formData.get("intent");
  const path = "/protected/categories?status=";
  if (!name || (intent !== "save" && intent !== "remove")) redirect(path + "label-invalid", RedirectType.replace);

  const color = formData.get("color");
  const icon = formData.get("icon");
  if (intent === "save" && ((!isLabelColor(color) && !isCustomLabelColor(color)) || !isLabelIcon(icon))) redirect(path + "label-invalid", RedirectType.replace);
  const requestedParent = formData.get("parent");
  let parentName: string | null = null;
  if (intent === "save" && requestedParent) {
    const labels = await getSavedLabels(supabase, user.id);
    if (!labels) redirect(path + "label-failed", RedirectType.replace);
    const parent = labels.find((label) => label.name === requestedParent && !label.parentName);
    if (!parent || parent.name.toLocaleLowerCase("nl-BE") === name.toLocaleLowerCase("nl-BE") ||
      labels.some((label) => label.parentName === name)) redirect(path + "label-parent-invalid", RedirectType.replace);
    parentName = parent.name;
  }

  const { error } = await supabase.from("saved_labels").upsert({
    user_id: user.id,
    name,
    active: intent === "save",
    ...(intent === "save" ? { color, icon, parent_name: parentName, parent_is_custom: true } : {}),
  });

  if (error) redirect(path + "label-failed", RedirectType.replace);
  revalidatePath("/protected", "layout");
  redirect(path + (intent === "save" ? "label-saved" : "label-removed"), RedirectType.replace);
}

export async function saveLabelColor(color: string) {
  if (!isCustomLabelColor(color)) return false;
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("saved_label_colors")
    .upsert({ user_id: user.id, color }, { onConflict: "user_id,color", ignoreDuplicates: true });
  return !error;
}

export async function setLabelFavorite(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = parseSavedLabel(formData.get("name"));
  const favorite = formData.get("favorite");
  const labels = await getSavedLabels(supabase, user.id);
  if ((favorite !== "yes" && favorite !== "no") || !labels?.some((label) => label.name === name)) {
    redirect("/protected/categories?status=label-favorite-failed", RedirectType.replace);
  }

  const { error } = await supabase.from("saved_label_preferences").upsert({
    user_id: user.id,
    label_name: name,
    favorite: favorite === "yes",
  });
  if (error) redirect("/protected/categories?status=label-favorite-failed", RedirectType.replace);
  revalidatePath("/protected", "layout");
}

export async function moveSavedLabel(move: LabelMove) {
  const name = parseSavedLabel(move?.name);
  const target = parseSavedLabel(move?.target);
  const placement = move?.placement;
  if (!name || !target || (placement !== "before" && placement !== "after")) return false;

  const { supabase, user } = await requireUser();
  const labels = await getSavedLabels(supabase, user.id);
  if (!labels) return false;
  const groups = labelGroups(labels);
  const roots = groups.map(({ parent }) => parent);
  const siblings = roots.some((label) => label.name === name)
    ? roots
    : groups.find(({ children }) => children.some((label) => label.name === name))?.children;
  if (!siblings?.some((label) => label.name === target)) return false;

  const sorted = reorderLabels(siblings, { name, target, placement });
  if (sorted === siblings) return true;
  const { error } = await supabase.from("saved_label_preferences").upsert(
    sorted.map((label, position) => ({ user_id: user.id, label_name: label.name, position })),
  );
  if (error) return false;
  revalidatePath("/protected", "layout");
  return true;
}
