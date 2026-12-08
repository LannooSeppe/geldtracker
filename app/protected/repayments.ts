import type { createClient } from "@/lib/supabase/server";

export type Repayment = {
  id: string;
  recipient: string;
  description: string;
  amount_cents: number;
  due_on: string;
  transaction_id: string | null;
};

const columns = "id, recipient, description, amount_cents, due_on, transaction_id";

export async function getRepayments(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const recent = supabase.from("repayments").select(columns).eq("user_id", userId)
    .not("transaction_id", "is", null).order("booked_at", { ascending: false }).order("id").limit(5);
  const open: Repayment[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase.from("repayments").select(columns).eq("user_id", userId)
      .is("transaction_id", null).order("due_on").order("id").range(offset, offset + size - 1);
    if (error || !data) return null;
    open.push(...data);
    if (data.length < size) break;
  }
  const { data: paid, error } = await recent;
  return error || !paid ? null : { open, paid };
}

export function repaymentReservations(open: Repayment[], currentMonth: string, nextMonth: string) {
  let thisMonth = 0;
  let next = 0;
  for (const item of open) {
    const dueMonth = item.due_on.slice(0, 7);
    if (dueMonth <= currentMonth) thisMonth += item.amount_cents;
    else if (dueMonth === nextMonth) next += item.amount_cents;
  }
  return { thisMonth, next };
}
