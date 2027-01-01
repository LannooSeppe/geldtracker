import { tracker, type Tracker } from "@/features/dashboard/tracker-context";
import { summariseYear, type YearBooking } from "./year-summary";

const batchSize = 500;

async function readBookings({ supabase, user }: Tracker, from: string, to: string) {
  const page = (offset: number) => supabase.from("transactions")
    .select("type, amount_cents, transaction_date, category, receipt_items", offset ? undefined : { count: "exact" })
    .eq("user_id", user.id).is("transfer_id", null)
    .gte("transaction_date", from).lte("transaction_date", to)
    .order("transaction_date").order("id").range(offset, offset + batchSize - 1);
  const first = await page(0);
  if (first.error || !first.data) return null;
  const offsets = [];
  for (let offset = batchSize; offset < (first.count ?? 0); offset += batchSize) offsets.push(offset);
  const rest = await Promise.all(offsets.map(page));
  if (rest.some(({ data, error }) => error || !data)) return null;
  return [first, ...rest].flatMap(({ data }) => data ?? []) as YearBooking[];
}

export async function getYearData(requested?: string) {
  const context = await tracker();
  const thisYear = Number(context.today.slice(0, 4));
  const asked = /^[1-9]\d{3}$/.test(requested ?? "") ? Number(requested) : thisYear;
  const year = Math.min(asked, thisYear);
  const [bookings, oldest] = await Promise.all([
    readBookings(context, year - 1 + "-01-01", year + "-12-31"),
    context.supabase.from("transactions").select("transaction_date").eq("user_id", context.user.id)
      .order("transaction_date").limit(1).maybeSingle(),
  ]);
  return {
    year, thisYear, today: context.today, savedLabels: context.savedLabels ?? [],
    firstYear: Math.min(year, Number(oldest.data?.transaction_date.slice(0, 4) ?? thisYear)),
    summary: bookings && summariseYear(bookings, year, context.today),
  };
}
