import type { createClient } from "@/lib/supabase/server";
import { isManagedCategory } from "./category-management";
import { isLabelColor, isLabelIcon, type SavedLabel } from "./label-style";

const defaultLabels: SavedLabel[] = [
  { name: "Abonnementen", color: "violet", icon: "subscriptions" },
  { name: "Boodschappen", color: "green", icon: "shopping" },
  { name: "Cadeaus", color: "rose", icon: "gift" },
  { name: "Gezondheid", color: "teal", icon: "health" },
  { name: "Horeca", color: "orange", icon: "cafe" },
  { name: "Huishouden", color: "blue", icon: "household" },
  { name: "Huisdieren", color: "amber", icon: "pets" },
  { name: "Huur", color: "violet", icon: "home" },
  { name: "Hygiëne", color: "rose", icon: "care" },
  { name: "Internet en telefonie", color: "blue", icon: "phone" },
  { name: "Kleding", color: "violet", icon: "clothes" },
  { name: "Loon", color: "green", icon: "salary" },
  { name: "Sport", color: "orange", icon: "sport" },
  { name: "Vervoer", color: "blue", icon: "transport" },
  { name: "Verzekeringen", color: "slate", icon: "insurance" },
  { name: "Voeding", color: "green", icon: "food" },
  { name: "Vrije tijd", color: "rose", icon: "leisure" },
  { name: "Water en energie", color: "amber", icon: "energy" },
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
  const labels: SavedLabel[] = [];
  const knownNames = new Set<string>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("saved_labels")
      .select("name, active, color, icon")
      .eq("user_id", userId)
      .order("name")
      .range(offset, offset + pageSize - 1);

    if (error || !data) return null;
    for (const { name, active, color, icon } of data) {
      const key = name.toLocaleLowerCase("nl-BE");
      knownNames.add(key);
      if (active) {
        const preset = defaultsByName.get(key);
        labels.push({
          name,
          color: isLabelColor(color) ? color : preset?.color ?? "slate",
          icon: isLabelIcon(icon) ? icon : preset?.icon ?? "tag",
        });
      }
    }
    if (data.length < pageSize) {
      for (const [key, label] of defaultsByName) {
        if (!knownNames.has(key)) labels.push(label);
      }
      return labels.sort((a, b) => a.name.localeCompare(b.name, "nl-BE"));
    }
  }
}
