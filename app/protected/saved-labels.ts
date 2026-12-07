import type { createClient } from "@/lib/supabase/server";
import { isManagedCategory } from "./category-management";

const defaultLabels = [
  "Abonnementen",
  "Boodschappen",
  "Cadeaus",
  "Gezondheid",
  "Horeca",
  "Huishouden",
  "Huisdieren",
  "Huur",
  "Hygiëne",
  "Internet en telefonie",
  "Kleding",
  "Loon",
  "Sport",
  "Vervoer",
  "Verzekeringen",
  "Voeding",
  "Vrije tijd",
  "Water en energie",
];

export function parseSavedLabel(input: unknown) {
  const label = typeof input === "string" ? input.trim() : "";
  return label.length <= 100 && isManagedCategory(label) ? label : null;
}

export async function getSavedLabels(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const labels: string[] = [];
  const knownNames = new Set<string>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("saved_labels")
      .select("name, active")
      .eq("user_id", userId)
      .order("name")
      .range(offset, offset + pageSize - 1);

    if (error || !data) return null;
    for (const { name, active } of data) {
      knownNames.add(name.toLocaleLowerCase("nl-BE"));
      if (active) labels.push(name);
    }
    if (data.length < pageSize) {
      for (const label of defaultLabels) {
        if (!knownNames.has(label.toLocaleLowerCase("nl-BE"))) labels.push(label);
      }
      return labels.sort((a, b) => a.localeCompare(b, "nl-BE"));
    }
  }
}
