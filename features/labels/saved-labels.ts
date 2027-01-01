import type { createClient } from "@/lib/supabase/server";
import { isManagedCategory } from "./category-management";
import { isCustomLabelColor, isLabelColor, isLabelIcon, type CustomLabelColor, type SavedLabel } from "./label-style";

const defaultLabels: SavedLabel[] = [
  { name: "Wonen", color: "violet", icon: "home" },
  { name: "Persoonlijk", color: "teal", icon: "care" },
  { name: "Financiën", color: "indigo", icon: "bank" },
  { name: "Abonnementen", color: "violet", icon: "subscriptions", parentName: "Financiën" },
  { name: "Boodschappen", color: "green", icon: "shopping", parentName: "Voeding" },
  { name: "Cadeaus", color: "rose", icon: "gift", parentName: "Vrije tijd" },
  { name: "Gezondheid", color: "teal", icon: "health", parentName: "Persoonlijk" },
  { name: "Horeca", color: "orange", icon: "cafe", parentName: "Voeding" },
  { name: "Huishouden", color: "blue", icon: "household", parentName: "Wonen" },
  { name: "Huisdieren", color: "amber", icon: "pets" },
  { name: "Huur", color: "violet", icon: "home", parentName: "Wonen" },
  { name: "Hygiëne", color: "rose", icon: "care", parentName: "Persoonlijk" },
  { name: "Internet en telefonie", color: "blue", icon: "phone", parentName: "Wonen" },
  { name: "Kleding", color: "violet", icon: "clothes", parentName: "Persoonlijk" },
  { name: "Loon", color: "green", icon: "salary", parentName: "Financiën" },
  { name: "Sport", color: "orange", icon: "sport" },
  { name: "Vervoer", color: "blue", icon: "transport" },
  { name: "Verzekeringen", color: "slate", icon: "insurance", parentName: "Financiën" },
  { name: "Terugbetalingen", color: "teal", icon: "bank", parentName: "Financiën" },
  { name: "Voeding", color: "green", icon: "food" },
  { name: "Vrije tijd", color: "rose", icon: "leisure" },
  { name: "Water en energie", color: "amber", icon: "energy", parentName: "Wonen" },
  { name: "Water", color: "sky", icon: "water", parentName: "Wonen" },
  { name: "Elektriciteit", color: "amber", icon: "electricity", parentName: "Wonen" },
  { name: "Brandstof", color: "orange", icon: "fuel", parentName: "Vervoer" },
  { name: "Openbaar vervoer", color: "blue", icon: "train", parentName: "Vervoer" },
  { name: "Parking", color: "slate", icon: "parking", parentName: "Vervoer" },
  { name: "Ski", color: "cyan", icon: "ski", parentName: "Sport" },
  { name: "Snowboard", color: "sky", icon: "snowboard", parentName: "Sport" },
  { name: "Fitness", color: "red", icon: "fitness", parentName: "Sport" },
  { name: "Games", color: "purple", icon: "games", parentName: "Vrije tijd" },
  { name: "Reizen", color: "sky", icon: "travel", parentName: "Vrije tijd" },
];

const defaultsByName = new Map(defaultLabels.map((label) => [label.name.toLocaleLowerCase("nl-BE"), label]));

export function parseSavedLabel(input: unknown) {
  const label = typeof input === "string" ? input.trim() : "";
  return label.length <= 100 && isManagedCategory(label) ? label : null;
}

export async function getSavedLabels(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const preferences = getLabelPreferences(supabase, userId);
  const labels: (SavedLabel & { followDefaultParent?: boolean })[] = [];
  const knownNames = new Set<string>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("saved_labels")
      .select("name, active, color, icon, parent_name, parent_is_custom")
      .eq("user_id", userId)
      .order("name")
      .range(offset, offset + pageSize - 1);

    if (error || !data) return null;
    for (const { name, active, color, icon, parent_name, parent_is_custom } of data) {
      const key = name.toLocaleLowerCase("nl-BE");
      knownNames.add(key);
      if (active) {
        const preset = defaultsByName.get(key);
        labels.push({
          name,
          color: isLabelColor(color) || isCustomLabelColor(color) ? color : preset?.color ?? "slate",
          icon: isLabelIcon(icon) ? icon : preset?.icon ?? "tag",
          parentName: parent_name ?? undefined,
          followDefaultParent: !parent_is_custom && !parent_name,
        });
      }
    }
    if (data.length < pageSize) {
      const keyFor = (name: string) => name.toLocaleLowerCase("nl-BE");
      const personalRoots = new Set(labels.flatMap((label) => label.parentName ? [keyFor(label.parentName)] : []));
      for (const [key, label] of defaultsByName) {
        if (!knownNames.has(key)) labels.push({ ...label, parentName: personalRoots.has(key) ? undefined : label.parentName });
      }
      const activeNames = new Map(labels.map((label) => [keyFor(label.name), label.name]));
      const byName = await preferences;
      return labels.map(({ followDefaultParent, ...label }) => {
        const key = keyFor(label.name);
        const parent = followDefaultParent && !personalRoots.has(key) ? defaultsByName.get(key)?.parentName : label.parentName;
        return {
          ...label,
          ...byName.get(label.name),
          parentName: parent ? activeNames.get(keyFor(parent)) : undefined,
        };
      }).sort((a, b) => a.name.localeCompare(b.name, "nl-BE"));
    }
  }
}

async function getLabelPreferences(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string,
) {
  const preferences = new Map<string, Pick<SavedLabel, "favorite" | "position">>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("saved_label_preferences")
      .select("label_name, favorite, position")
      .eq("user_id", userId)
      .order("label_name")
      .range(offset, offset + pageSize - 1);
    if (error || !data) return new Map<string, Pick<SavedLabel, "favorite" | "position">>();
    for (const { label_name, favorite, position } of data) {
      preferences.set(label_name, { favorite, position: position ?? undefined });
    }
    if (data.length < pageSize) return preferences;
  }
}

export async function getSavedLabelColors(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string,
) {
  const colors: CustomLabelColor[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("saved_label_colors").select("color")
      .eq("user_id", userId).order("created_at").order("color").range(offset, offset + pageSize - 1);
    if (error || !data) return null;
    for (const { color } of data) if (isCustomLabelColor(color)) colors.push(color);
    if (data.length < pageSize) return colors;
  }
}
