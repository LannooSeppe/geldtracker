export function isManagedCategory(category: unknown): category is string {
  if (typeof category !== "string") return false;

  const normalized = category.trim().toLocaleLowerCase("nl-BE");
  return normalized !== "" && normalized !== "gemengd";
}
