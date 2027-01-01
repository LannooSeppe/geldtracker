import { requireUser } from "@/lib/supabase/require-user";
import { brusselsDate } from "@/lib/monthly-calendar";
import { storedReceiptItemsSchema } from "@/features/receipts/receipt-items";
import { Prices, type Price } from "./lab";
import { failed } from "./panel-ui";

export async function PricesPanel() {
  const { supabase: db, user } = await requireUser();
  const today = brusselsDate();
  const prices: Price[] = [];
  for (let n = 0; ; n += 200) {
    const { data } = await db
      .from("transactions")
      .select("id,description,merchant,receipt_items,transaction_date")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .is("transfer_id", null)
      .not("receipt_items", "is", null)
      .lte("transaction_date", today)
      .order("transaction_date", { ascending: false })
      .order("id")
      .range(n, n + 199);
    if (!data) return failed;
    for (const r of data)
      for (const item of storedReceiptItemsSchema.safeParse(r.receipt_items)
        .data || []) {
        if (
          item.lineTotalCents &&
          item.lineTotalCents > 0 &&
          item.quantity &&
          item.quantity > 0 &&
          item.name.trim()
        )
          prices.push({
            id: r.id,
            name: item.name,
            store: r.merchant || r.description,
            date: r.transaction_date,
            price: Math.round(item.lineTotalCents / item.quantity),
          });
      }
    if (data.length < 200) break;
  }
  return <Prices rows={prices} />;
}
