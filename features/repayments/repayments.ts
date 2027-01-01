import type { createClient } from "@/lib/supabase/server";

export type RepaymentDirection = "to_pay" | "to_receive";

export type Repayment = {
  id: string;
  recipient: string;
  description: string;
  amount_cents: number;
  due_on: string | null;
  direction: RepaymentDirection;
  transaction_id: string | null;
};

export type RepaymentsByDirection = Record<RepaymentDirection, { open: Repayment[]; paid: Repayment[] }>;

const columns = "id, recipient, description, amount_cents, due_on, direction, transaction_id";

export async function getRepayments(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  function recent(direction: RepaymentDirection) {
    return supabase.from("repayments").select(columns).eq("user_id", userId).eq("direction", direction)
      .not("transaction_id", "is", null).order("booked_at", { ascending: false }).order("id").limit(5);
  }
  const recentBookings = Promise.all([recent("to_pay"), recent("to_receive")]);
  const result: RepaymentsByDirection = {
    to_pay: { open: [], paid: [] },
    to_receive: { open: [], paid: [] },
  };
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase.from("repayments").select(columns).eq("user_id", userId)
      .is("transaction_id", null).order("due_on", { nullsFirst: false }).order("id").range(offset, offset + size - 1);
    if (error || !data) return null;
    for (const item of data as Repayment[]) result[item.direction].open.push(item);
    if (data.length < size) break;
  }
  const [paid, received] = await recentBookings;
  if (paid.error || received.error || !paid.data || !received.data) return null;
  result.to_pay.paid = paid.data;
  result.to_receive.paid = received.data;
  return result;
}

export function repaymentReservations(open: Repayment[], currentMonth: string, nextMonth: string) {
  let thisMonth = 0;
  let next = 0;
  for (const item of open) {
    if (item.direction !== "to_pay" || !item.due_on) continue;
    const dueMonth = item.due_on.slice(0, 7);
    if (dueMonth <= currentMonth) thisMonth += item.amount_cents;
    else if (dueMonth === nextMonth) next += item.amount_cents;
  }
  return { thisMonth, next };
}
