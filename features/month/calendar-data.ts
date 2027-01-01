import { isCustomLabelColor, labelSwatches, type SavedLabel } from "@/features/labels/label-style";

type Booking = {
  account_id: string;
  type: string;
  transfer_id: string | null;
};

type Route = { from?: string; to?: string };
export type TransferRoutes = Map<string, Route>;

export function recordTransfer(routes: TransferRoutes, booking: Booking) {
  if (!booking.transfer_id) return;
  const route = routes.get(booking.transfer_id) ?? {};
  if (booking.type === "expense") route.from = booking.account_id;
  if (booking.type === "income") route.to = booking.account_id;
  routes.set(booking.transfer_id, route);
}

export function accountLine(booking: Booking, routes: TransferRoutes, names: Map<string, string>) {
  const name = (id?: string) => (id && names.get(id)) || "Onbekende rekening";
  if (!booking.transfer_id) return name(booking.account_id);
  const route = routes.get(booking.transfer_id);
  const from = booking.type === "expense" ? booking.account_id : route?.from;
  const to = booking.type === "income" ? booking.account_id : route?.to;
  return name(from) + " → " + name(to);
}

export type CalendarBooking = Booking & {
  id: string;
  amount_cents: number;
  description: string;
  transaction_date: string;
  labels: string[];
  hasReceipt: boolean;
};

type Marker = { name: string; color: string };
export type CalendarDay = {
  expenses: number;
  income: number;
  entries: {
    id: string;
    type: string;
    amount: number;
    description: string;
    account: string;
    labels: Marker[];
    hasReceipt: boolean;
  }[];
  markers: Marker[];
};

export function buildCalendar(
  bookings: CalendarBooking[],
  routes: TransferRoutes,
  accounts: Map<string, string>,
  labels: SavedLabel[],
) {
  const colors = new Map(labels.map(({ name, color }) => [
    name.toLocaleLowerCase("nl-BE"), isCustomLabelColor(color) ? color : labelSwatches[color],
  ]));
  const days: Record<string, CalendarDay> = {};
  for (const booking of bookings) {
    const day = days[booking.transaction_date] ??= { expenses: 0, income: 0, entries: [], markers: [] };
    const type = booking.transfer_id ? "transfer" : booking.type;
    if (type === "expense") day.expenses += booking.amount_cents;
    if (type === "income") day.income += booking.amount_cents;
    day.entries.push({
      id: booking.id,
      type,
      amount: booking.amount_cents,
      description: booking.description,
      account: accountLine(booking, routes, accounts),
      hasReceipt: booking.hasReceipt,
      labels: type === "transfer"
        ? [{ name: "Overschrijving", color: labelSwatches.indigo }]
        : booking.labels.map((name) => ({
            name, color: colors.get(name.toLocaleLowerCase("nl-BE")) ?? labelSwatches.slate,
          })),
    });
  }

  for (const day of Object.values(days)) {
    const counts = new Map<string, Marker & { count: number }>();
    for (const entry of day.entries) {
      // A mixed receipt contributes at most one vote per label.
      for (const marker of entry.labels) {
        const previous = counts.get(marker.name);
        counts.set(marker.name, { ...marker, count: (previous?.count ?? 0) + 1 });
      }
    }
    day.markers = [...counts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "nl-BE"))
      .slice(0, 3);
  }
  return days;
}
