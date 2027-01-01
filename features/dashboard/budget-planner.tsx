import { requireUser } from "@/lib/supabase/require-user";
import { money, offset } from "@/features/insights/maths";
import { PurchaseCheck } from "./purchase-check";

// Looks at the last 28 days to estimate what is left at the end of the month.
export async function BudgetPlanner({ available, days, today }: { available: number; days: number; today: string }) {
  const { supabase, user } = await requireUser();
  let recent = 0;
  for (let n = 0; ; n += 200) {
    const { data, error } = await supabase
      .from("transactions")
      .select("amount_cents")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .is("transfer_id", null)
      .is("recurring_expense_id", null)
      .gte("transaction_date", offset(today, -27))
      .lte("transaction_date", today)
      .order("id")
      .range(n, n + 199);
    if (error || !data) return <p className="text-sm text-muted-foreground">De schatting kon niet worden geladen.</p>;
    for (const row of data) recent += row.amount_cents;
    if (data.length < 200) break;
  }
  const pace = Math.round(recent / 28);
  const expected = available - pace * (days - 1);
  return (
    <>
      {expected < 0 && (
        <p className="rounded-xl border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
          Als je zo blijft uitgeven, kom je deze maand naar schatting {money(-expected)} tekort.
        </p>
      )}
      <PurchaseCheck available={available} days={days} pace={pace} />
    </>
  );
}
