import Link from "next/link";
import { requireUser } from "@/lib/supabase/require-user";
import { brusselsDate } from "@/lib/monthly-calendar";
import { manage } from "@/features/insights/actions";
import { dateLabel, money, offset, period } from "@/features/insights/maths";
import { btn, card, failed, field, heading, note } from "@/features/insights/panel-ui";
import { allocateExpenseCategories } from "./expense-breakdown";

type Tx = {
  transaction_date: string;
  amount_cents: number;
  type: string;
  category: string;
  receipt_items: unknown;
};

// Income and spending since the last salary, next to the calendar month above it.
export async function PayPeriod() {
  const { supabase: db, user } = await requireUser();
  const today = brusselsDate();
  const plan = await db
    .from("tracker_plans")
    .select("payday,salary")
    .eq("user_id", user.id)
    .limit(1);
  if (plan.error) return failed;
  const { payday = 1, salary = "" } = plan.data?.[0] || {};
  const rows: Tx[] = [];
  for (let n = 0; ; n += 200) {
    const { data } = await db
      .from("transactions")
      .select(
        "transaction_date,amount_cents,type,category,receipt_items",
      )
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .gte("transaction_date", offset(today, -90))
      .lte("transaction_date", today)
      .order("transaction_date", { ascending: false })
      .order("id")
      .range(n, n + 199);
    if (!data) return failed;
    rows.push(...data);
    if (data.length < 200) break;
  }
  const latest = salary
    ? rows.find(
        (r) =>
          r.type === "income" &&
          r.category?.toLowerCase() === salary.toLowerCase(),
      )?.transaction_date
    : undefined;
  const { start, end, actual, elapsed } = period(today, payday, latest);
  const summary = new Map<string, number>();
  const base = offset(start, -elapsed);
  let income = 0,
    outgo = 0,
    before = 0;
  for (const row of rows) {
    const d = row.transaction_date;
    if (d < start) {
      if (d >= base && row.type === "expense") before += row.amount_cents;
      continue;
    }
    if (row.type === "income") {
      income += row.amount_cents;
      continue;
    }
    outgo += row.amount_cents;
    for (const item of allocateExpenseCategories(
      row.amount_cents,
      row.category,
      row.receipt_items,
    )) {
      const label = item.category || "Zonder label";
      summary.set(label, (summary.get(label) || 0) + item.amountCents);
    }
  }
  const sorted = [...summary].sort((a, b) => b[1] - a[1]);
  return (
    <div id="loonperiode" className="grid scroll-mt-4 items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className={card}>
        <h2 className={heading}>
          {actual ? "Sinds je loonstorting" : "Huidige periode"}
        </h2>
        <p className={note}>
          {dateLabel(start)} – {dateLabel(today)} · {elapsed} {elapsed === 1 ? "dag" : "dagen"}
        </p>
        {salary && !actual && (
          <p className={note}>Geen recente inkomst met dit label gevonden.</p>
        )}
        <div className="grid grid-cols-2 gap-3">
          {[
            ["Inkomsten", income],
            ["Uitgaven", outgo],
          ].map(([l, v]) => (
            <div key={l} className="min-w-0 rounded-xl bg-muted p-3">
              <p className={note}>{l}</p>
              <strong className="break-words">{money(Number(v))}</strong>
            </div>
          ))}
        </div>
        <p className="text-sm">
          Saldo van de periode <strong>{money(income - outgo)}</strong>
        </p>
        <p className={note}>
          {money(Math.abs(outgo - before))}{" "}
          {outgo >= before ? "meer" : "minder"} uitgegeven dan in de{" "}
          {elapsed === 1 ? "dag" : elapsed + " dagen"} ervoor. Interne overschrijvingen tellen niet mee.
        </p>
        <p className={note}>
          {end > today
            ? "Volgende verwachte start " + dateLabel(end)
            : "De verwachte loondatum is verstreken. Controleer je loonboeking."}
        </p>
        <h3 className="border-t pt-4 font-semibold">Uitgaven per label</h3>
        {!sorted.length && (
          <p className={note}>Nog geen uitgaven in deze periode.</p>
        )}
        {sorted.map(([name, value]) => (
          <div key={name}>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="min-w-0 break-words">{name}</span>
              <strong>{money(value)}</strong>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width:
                    Math.max(
                      0,
                      Math.min(100, (100 * value) / Math.max(outgo, 1)),
                    ) + "%",
                }}
              />
            </div>
          </div>
        ))}
        <Link
          className="block py-2 text-sm font-medium text-primary underline"
          href={
            "/protected/transactions?type=expense&from=" +
            start +
            "&to=" +
            today
          }
        >
          Bekijk uitgaven van deze periode
        </Link>
      </section>
      <details className={card}>
        <summary className="cursor-pointer font-semibold">
          Loonperiode instellen
        </summary>
        <p className={note}>
          De meest recente inkomst met dit label uit de laatste 40 dagen
          bepaalt de start. Zonder match gebruiken we de vaste dag. De
          volgende datum is een schatting. De kalender, reserveringen en het
          dagbudget blijven per kalendermaand.
        </p>
        <form action={manage} className="space-y-3 text-sm">
          <label className="block">
            Vaste startdag (1–31)
            <input
              type="number"
              min="1"
              max="31"
              name="day"
              required
              className={field}
              defaultValue={payday}
            />
          </label>
          <label className="block">
            Loonlabel (optioneel)
            <input
              className={field}
              list="income-labels"
              name="salary"
              maxLength={100}
              defaultValue={salary}
              placeholder="Loon"
            />
          </label>
          <datalist id="income-labels">
            {[
              ...new Set([
                "Loon",
                ...rows
                  .filter((r) => r.type === "income" && r.category)
                  .map((r) => r.category),
              ]),
            ].map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          <button className={btn} name="op" value="plan">
            Periode opslaan
          </button>
        </form>
      </details>
    </div>
  );
}
