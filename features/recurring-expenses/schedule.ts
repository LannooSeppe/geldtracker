// Plain date rules without other imports, shared by the app and the notification sender.
export const periods = [
  { value: "week", label: "Elke week", short: "per week" },
  { value: "month", label: "Elke maand", short: "per maand" },
  { value: "year", label: "Elk jaar", short: "per jaar" },
] as const;
export type Period = (typeof periods)[number]["value"];
export type Schedule = { starts_on: string; due_day: number; period: Period };

const iso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(date: string, days: number) {
  return iso(new Date(Date.parse(date + "T00:00:00Z") + days * 86400000));
}

export function recurringPaymentDate(month: string, dueDay: number) {
  const last = new Date(month + "-01T00:00:00Z");
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return month + "-" + String(Math.min(dueDay, last.getUTCDate())).padStart(2, "0");
}

// All payment days from one date up to and including another.
export function paymentDates({ starts_on, due_day, period }: Schedule, from: string, to: string) {
  const first = recurringPaymentDate(starts_on.slice(0, 7), due_day);
  const dates: string[] = [];
  if (period === "week") {
    const gap = Math.ceil((Date.parse(from) - Date.parse(first)) / (7 * 86400000));
    for (let date = addDays(first, Math.max(0, gap) * 7); date <= to; date = addDays(date, 7)) dates.push(date);
    return dates;
  }
  const start = from > first ? from : first;
  for (const cursor = new Date(start.slice(0, 7) + "-01T00:00:00Z"); iso(cursor) <= to; cursor.setUTCMonth(cursor.getUTCMonth() + 1)) {
    const month = iso(cursor).slice(0, 7);
    if (period === "year" && month.slice(5) !== starts_on.slice(5, 7)) continue;
    const date = recurringPaymentDate(month, due_day);
    if (date >= start && date <= to) dates.push(date);
  }
  return dates;
}
