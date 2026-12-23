const day = 86400000;
export function distance(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / day);
}
export function offset(date: string, n: number) {
  return new Date(Date.parse(date) + n * day).toISOString().slice(0, 10);
}
function payday(date: string, n: number, d: number) {
  const anchor = new Date(date);
  const last = new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + n + 1, 0),
  );
  last.setUTCDate(Math.min(last.getUTCDate(), d));
  return last.toISOString().slice(0, 10);
}
export function period(today: string, d: number, latest: string | undefined) {
  const n = payday(today, 0, d) > today ? -1 : 0;
  const actual =
    latest && latest <= today && distance(latest, today) < 40 ? latest : null;
  const start = actual || payday(today, n, d);
  // A salary arriving a few days early still belongs to the coming pay date.
  const next = payday(start, 0, d);
  const end = actual
    ? payday(start, distance(start, next) > 14 ? 0 : 1, d)
    : payday(today, n + 1, d);
  return {
    start,
    end,
    actual,
    days: Math.max(0, distance(today, end)),
    elapsed: distance(start, today) + 1,
  };
}
export const money = (cents: number) =>
  new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
export const dateLabel = (date: string) =>
  date.slice(0, 10).split("-").reverse().join("/");
export function perDay(available: number, days: number) {
  return Math.floor(Math.max(0, available) / Math.max(1, days));
}
