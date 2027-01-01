import type { createClient } from "@/lib/supabase/server";
import { isManagedCategory } from "./category-management";

const size = 1000;

// Number of transactions per label. Later pages load together, so thousands of bookings stay quick.
export async function getLabelUsage(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string,
) {
  const page = (offset: number, count?: "exact") => supabase.from("transactions")
    .select("category", { count }).eq("user_id", userId).is("transfer_id", null)
    .order("id").range(offset, offset + size - 1);
  const first = await page(0, "exact");
  if (first.error || first.count === null) return null;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(first.count / size) - 1) }, (_, i) => page((i + 1) * size)),
  );
  const usage = new Map<string, number>();
  for (const { data, error } of [first, ...rest]) {
    if (error || !data) return null;
    for (const { category } of data) {
      if (isManagedCategory(category)) usage.set(category, (usage.get(category) ?? 0) + 1);
    }
  }
  return usage;
}
