import { createClient } from "@/lib/supabase/server";
const tables = [
  ["profiles", "user_id"],
  ["accounts", "id"],
  ["transactions", "id"],
  ["saved_labels", "name"],
  ["saved_label_preferences", "label_name"],
  ["monthly_finance_targets", "month", "category"],
  ["repayments", "id"],
  ["recurring_expenses", "id"],
  ["tracker_rules", "id"],
  ["tracker_pots", "id"],
  ["tracker_shares", "booking"],
  ["tracker_plans", "user_id"],
  ["tracker_history", "id"],
] as const;
export async function GET() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (!user) return new Response("Log opnieuw in.", { status: 401, headers });
  const result: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    email: user.email,
  };
  for (const [table, ...keys] of tables) {
    const rows: unknown[] = [];
    for (;;) {
      const q = db
        .from(table)
        .select("*", { count: "exact" })
        .eq("user_id", user.id);
      for (const key of keys) q.order(key);
      const { data, error, count } = await q.range(
        rows.length,
        rows.length + 499,
      );
      if (
        error ||
        !data ||
        count === null ||
        (!data.length && count > rows.length)
      )
        return new Response(
          "De export is onvolledig. Controleer je database-updates en probeer opnieuw.",
          { status: 503, headers },
        );
      rows.push(...data);
      if (rows.length >= count) break;
    }
    result[table] = rows;
  }
  return Response.json(result, {
    headers: {
      ...headers,
      "Content-Disposition":
        'attachment; filename="geldtracker-persoonlijk.json"',
    },
  });
}
