import { Suspense } from "react";
import Link from "next/link";
import {
  ChartNoAxesCombined,
  PiggyBank,
  Tags,
  ShoppingBasket,
  History,
  Users,
} from "lucide-react";
import { PageHeading } from "../page-heading";
import { PageLoader } from "../page-loader";
import { requireUser } from "../actions/require-user";
import { getDashboardData } from "../dashboard-data";
import { getSavedLabels } from "../saved-labels";
import { brusselsDate, lastDayOfMonth } from "../monthly-calendar";
import { storedReceiptItemsSchema } from "../receipt-items";
import { allocateExpenseCategories } from "../expense-breakdown";
import { manage } from "./actions";
import { Lab, Prices, type Price } from "./lab";
import { period, distance, dateLabel, money, offset } from "./maths";
const tabs = [
  ["budget", "Budget", ChartNoAxesCombined],
  ["potjes", "Spaarpotjes", PiggyBank],
  ["regels", "Labelregels", Tags],
  ["prijzen", "Prijzen", ShoppingBasket],
  ["delen", "Delen", Users],
  ["herstel", "Herstel", History],
] as const;
const card = "min-w-0 space-y-4 rounded-3xl border bg-card p-4 sm:p-5";
const field =
  "mt-1 block h-11 min-w-0 w-full rounded-xl border bg-background px-3 text-base";
const btn =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground";
const note = "text-sm text-muted-foreground";
const heading = "text-lg font-bold tracking-tight";
type Props = {
  searchParams: Promise<{ tab?: string; result?: string; page?: string }>;
};
export default function Insights(props: Props) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-3 py-5 sm:p-6">
      <PageHeading title="Inzichten" backHref="/protected" backLabel="Terug" />
      <Suspense fallback={<PageLoader label="Inzichten laden" />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
const messages = new Map([
  ["paid", "Er is al een terugbetaling geboekt. De verdeling blijft behouden."],
  ["invalid", "Controleer je invoer."],
  ["ok", "Opgeslagen."],
  ["failed", "Opslaan mislukt."],
  [
    "conflict",
    "De gegevens zijn gewijzigd of de rekening is niet beschikbaar. Er is niets aangepast.",
  ],
  ["undone", "Import teruggedraaid. Nieuwe boekingen staan in de prullenbak."],
  ["restored", "Boekingen hersteld."],
]);
async function Content({ searchParams }: Props) {
  const { tab, result, page } = await searchParams;
  const key = tabs.find(([v]) => v === tab)?.[0] || "budget";
  return (
    <>
      <nav
        aria-label="Inzichten"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border bg-card p-2 sm:grid-cols-6"
      >
        {tabs.map(([value, name, Icon]) => (
          <Link
            key={value}
            href={"/protected/insights?tab=" + value}
            prefetch={false}
            aria-current={key === value ? "page" : undefined}
            className="flex min-w-0 flex-col items-center gap-1 rounded-xl py-3 text-xs font-medium text-muted-foreground hover:bg-muted aria-[current]:bg-accent aria-[current]:text-primary sm:text-sm"
          >
            <Icon size={19} />
            {name}
          </Link>
        ))}
      </nav>
      {result && messages.has(result) && (
        <p className="rounded-xl border bg-card p-3" role="status">
          {messages.get(result)}
        </p>
      )}
      <Suspense key={key} fallback={<PageLoader label="Details laden" />}>
        <Panel
          tab={key}
          page={Math.max(1, Math.min(10000, parseInt(page || "1", 10) || 1))}
        />
      </Suspense>
    </>
  );
}
const failed = (
  <p role="alert" className={card}>
    Laden mislukt. Controleer je verbinding en de database-update voor
    Inzichten.
  </p>
);
function Drop({ op, id }: { op: string; id: string }) {
  return (
    <form action={manage} className="flex flex-wrap items-center gap-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <label>
        <input type="checkbox" name="confirm" value="yes" required />{" "}
        Verwijderen bevestigen
      </label>
      <button name="op" value={op} className="min-h-11 text-primary underline">
        Verwijderen
      </button>
    </form>
  );
}
type Pot = { id: string; name: string; allocated: number; goal: number };
function PotForm({ pot }: { pot?: Pot }) {
  return (
    <form action={manage} className="grid min-w-0 gap-3 text-sm sm:grid-cols-3">
      <input type="hidden" name="id" value={pot?.id || ""} />
      <label>
        Naam
        <input
          className={field}
          name="name"
          maxLength={60}
          required
          defaultValue={pot?.name}
          placeholder="Vakantie"
        />
      </label>
      <label>
        Doel (€)
        <input
          className={field}
          name="goal"
          inputMode="decimal"
          required
          defaultValue={pot ? pot.goal / 100 : ""}
        />
      </label>
      <label>
        Toegewezen (€)
        <input
          className={field}
          name="allocated"
          inputMode="decimal"
          defaultValue={pot ? pot.allocated / 100 : "0"}
        />
      </label>
      <button className={btn} name="op" value="pot">
        {pot ? "Opslaan" : "Potje aanmaken"}
      </button>
    </form>
  );
}
async function Panel({ tab, page }: { tab: string; page: number }) {
  const { supabase: db, user } = await requireUser();
  const today = brusselsDate();
  if (tab === "herstel") {
    const { data } = await db
      .from("tracker_history")
      .select("id,kind,title,created_at,bookings")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * 15, page * 15);
    if (!data) return failed;
    return (
      <section className={card}>
        <h2 className={heading}>Prullenbak en bankimports</h2>
        <p className={note}>
          Alleen acties sinds deze update. Elke bevestigde reeks is een aparte
          import. Bij terugdraaien blijven bestaande boekingen behouden en
          worden de nieuwe naar de prullenbak verplaatst. Bewerkte imports
          worden geblokkeerd.
        </p>
        {!data.length && <p>Geen acties op deze pagina.</p>}
        {data.slice(0, 15).map((h) => {
          const imported = h.kind === "import";
          return (
            <details key={h.id} className="border-t py-2">
              <summary className="cursor-pointer break-words py-2 font-semibold">
                {imported ? "Bankimport" : "Prullenbak"} · {h.title}
                <span className="block text-xs font-normal text-muted-foreground">
                  {new Date(h.created_at).toLocaleString("nl-BE", {
                    timeZone: "Europe/Brussels",
                  })}
                </span>
              </summary>
              {(
                h.bookings as Array<{
                  id: string;
                  description: string;
                  type: string;
                  amount_cents: number;
                  transaction_date: string;
                  transfer_id: string | null;
                }>
              )
                .filter((b) => !b.transfer_id || b.type === "expense")
                .map((b) => (
                  <p key={b.id} className="break-words py-1 text-sm">
                    {dateLabel(b.transaction_date)} · {b.description} ·{" "}
                    {money(b.amount_cents)}
                  </p>
                ))}
              <form
                action={manage}
                className="mt-3 flex flex-wrap items-center gap-3 text-sm"
              >
                <input type="hidden" name="id" value={h.id} />
                <label>
                  <input type="checkbox" required name="confirm" value="yes" />{" "}
                  Hele reeks bevestigen
                </label>
                <button name="op" value={h.kind} className={btn}>
                  {imported ? "Import terugdraaien" : "Herstellen"}
                </button>
              </form>
            </details>
          );
        })}
        <div className="flex justify-between text-sm underline">
          {page > 1 && (
            <Link href={"/protected/insights?tab=herstel&page=" + (page - 1)}>
              Vorige
            </Link>
          )}
          {data.length > 15 && (
            <Link href={"/protected/insights?tab=herstel&page=" + (page + 1)}>
              Volgende
            </Link>
          )}
        </div>
      </section>
    );
  }
  if (tab === "regels") {
    const [{ data }, labels] = await Promise.all([
      db
        .from("tracker_rules")
        .select("id,pattern,category")
        .eq("user_id", user.id)
        .order("pattern"),
      getSavedLabels(db, user.id),
    ]);
    if (!data) return failed;
    return (
      <section className={card}>
        <h2 className={heading}>Automatische labels bij bankimport</h2>
        <p className={note}>
          Als de omschrijving deze tekst bevat, krijgt de regel dit label. De
          langste overeenkomst gaat voor. Je kunt het voorstel aanpassen. Sla
          dezelfde zoektekst opnieuw op om de regel te wijzigen.
        </p>
        <form
          action={manage}
          className="grid items-end gap-3 text-sm sm:grid-cols-[1fr_1fr_auto]"
        >
          <label>
            Tekst in omschrijving
            <input
              name="pattern"
              className={field}
              placeholder="colruyt"
              minLength={2}
              maxLength={100}
              required
            />
          </label>
          <label>
            Label
            <input
              name="category"
              list="labels"
              placeholder="Boodschappen"
              className={field}
              maxLength={100}
              required
            />
          </label>
          <datalist id="labels">
            {labels?.map((l) => (
              <option key={l.name} value={l.name} />
            ))}
          </datalist>
          <button name="op" value="rule" className={btn}>
            Regel opslaan
          </button>
        </form>
        {data.map((r) => (
          <details key={r.id} className="border-t">
            <summary className="cursor-pointer break-words py-3">
              {r.pattern} → <strong>{r.category}</strong>
            </summary>
            <Drop id={r.id} op="drop-rule" />
          </details>
        ))}
      </section>
    );
  }
  if (tab === "potjes") {
    const [{ data }, dash] = await Promise.all([
      db
        .from("tracker_pots")
        .select("id,name,goal,allocated")
        .eq("user_id", user.id)
        .order("name"),
      getDashboardData(),
    ]);
    if (!data || dash.error || dash.balanceError) return failed;
    const savings = (dash.accounts || [])
      .filter((a) => a.type === "savings")
      .reduce(
        (n, a) => n + a.opening_balance_cents + (dash.changes.get(a.id) || 0),
        0,
      );
    const left = savings - data.reduce((s, p) => s + p.allocated, 0);
    return (
      <>
        <section className={card}>
          <h2 className={heading}>Je spaargeld verdelen</h2>
          <p className="text-2xl font-bold text-primary">
            {money(Math.abs(left))}{" "}
            {left < 0 ? "te veel toegewezen" : "nog te verdelen"}
          </p>
          <p className={note}>
            Totaal op actieve spaarrekeningen {money(savings)}. Potjes verdelen
            dit bedrag virtueel. Je rekeningen en maanddoel blijven ongewijzigd.
          </p>
          <PotForm />
        </section>
        <div className="grid gap-4 sm:grid-cols-2">
          {(data as Pot[]).map((p) => (
            <section key={p.id} className={card}>
              <h2 className={heading + " break-words"}>{p.name}</h2>
              <p>
                {money(p.allocated)} van {money(p.goal)}
              </p>
              <progress
                className="w-full accent-primary"
                aria-label={p.name}
                value={Math.min(p.allocated, p.goal)}
                max={p.goal}
              />
              <p className={note}>
                {p.goal <= p.allocated
                  ? "Doel bereikt"
                  : money(p.goal - p.allocated) + " te gaan"}
              </p>
              <details>
                <summary className="cursor-pointer py-2 text-sm text-primary">
                  Potje beheren
                </summary>
                <PotForm pot={p} />
                <Drop op="drop-pot" id={p.id} />
              </details>
            </section>
          ))}
        </div>
      </>
    );
  }
  if (tab === "prijzen") {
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
  if (tab === "delen") {
    const { data } = await db
      .from("tracker_shares")
      .select(
        "booking,own_cents,transactions(description,amount_cents,transaction_date)",
      )
      .eq("user_id", user.id);
    if (!data) return failed;
    return (
      <section className={card}>
        <h2 className={heading}>Gedeelde uitgaven</h2>
        <p className={note}>
          Kies bij Transacties ‘Selecteren of kosten delen’ en daarna ‘Uitgave
          delen’. De hele betaling blijft op je rekening. Je eigen aandeel zie
          je hieronder.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className={btn} href="/protected/transactions?type=expense">
            Uitgave kiezen
          </Link>
          <Link
            href="/protected?repaymentView=receive#terugbetalingen"
            className="py-2 underline"
          >
            Te ontvangen
          </Link>
        </div>
        {data.map((r) => {
          const t = Array.isArray(r.transactions)
            ? r.transactions[0]
            : r.transactions;
          return (
            t && (
              <div className="border-t pt-3" key={r.booking}>
                <strong>
                  {t.description} · {dateLabel(t.transaction_date)}
                </strong>
                <p className={note}>
                  {money(t.amount_cents)} betaald · {money(r.own_cents)} eigen
                  aandeel · {money(t.amount_cents - r.own_cents)} verdeeld
                </p>
                <form action={manage} className="mt-2 text-sm">
                  <input type="hidden" name="id" value={r.booking} />
                  <label>
                    <input
                      type="checkbox"
                      name="confirm"
                      value="yes"
                      required
                    />{" "}
                    Verwijder ook alle openstaande terugbetalingen van deze
                    verdeling
                  </label>
                  <button
                    className="block min-h-11 text-primary underline"
                    name="op"
                    value="unshare"
                  >
                    Verdeling terugdraaien
                  </button>
                </form>
              </div>
            )
          );
        })}
      </section>
    );
  }
  return <Budget />;
}
async function Budget() {
  const { supabase: db, user } = await requireUser();
  const [dash, plan] = await Promise.all([
    getDashboardData(),
    db
      .from("tracker_plans")
      .select("payday,salary")
      .eq("user_id", user.id)
      .limit(1),
  ]);
  if (plan.error || dash.balanceError || dash.error) return failed;
  const { today, month, availableBudget: b } = dash;
  const { payday = 1, salary = "" } = plan.data?.[0] || {};
  const available =
    b.checking === null ||
    b.savingsRemaining === null ||
    b.repaymentReserve === null ||
    !b.planned ||
    !b.recurringSyncOk
      ? null
      : b.checking -
        b.savingsRemaining -
        b.repaymentReserve -
        b.planned.reduce((sum, p) => sum + p.amount_cents, 0);
  const days = distance(today, lastDayOfMonth(month)) + 1;
  type Tx = {
    transaction_date: string;
    amount_cents: number;
    description: string;
    type: string;
    category: string;
    recurring_expense_id: string | null;
    receipt_items: unknown;
  };
  const rows: Tx[] = [];
  for (let n = 0; ; n += 200) {
    const { data } = await db
      .from("transactions")
      .select(
        "transaction_date,amount_cents,description,type,category,recurring_expense_id,receipt_items",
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
  const since = offset(today, -27);
  const base = offset(start, -elapsed);
  let recent = 0,
    income = 0,
    outgo = 0,
    before = 0;
  for (const row of rows) {
    const d = row.transaction_date;
    if (d >= since && row.type === "expense" && !row.recurring_expense_id)
      recent += row.amount_cents;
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
  const pace = Math.round(recent / 28);
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <div className="grid min-w-0 gap-4">
        {available === null ? (
          <p className={card}>
            Geen betrouwbaar dagbudget beschikbaar. Controleer je zichtrekening
            en reserveringen.
          </p>
        ) : (
          <Lab available={available} days={days} pace={pace} />
        )}
        {available !== null && pace * (days - 1) > available && (
          <p className="rounded-2xl border border-amber-500/60 bg-amber-500/10 p-4 text-sm">
            Bij dit uitgavenpatroon kom je naar schatting{" "}
            {money(pace * (days - 1) - available)} tekort tegenover je vrije
            maandbudget.
          </p>
        )}
        <p className={note}>
          De schatting gaat uit van volledige invoer. Ontbrekende dagen tellen
          als € 0. De echte uitkomst kan afwijken.
        </p>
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
      <section className={card}>
        <h2 className={heading}>
          {actual ? "Sinds je loonstorting" : "Huidige periode"}
        </h2>
        <p className={note}>
          {dateLabel(start)} – {dateLabel(today)} · {elapsed} dagen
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
          {outgo >= before ? "meer" : "minder"} uitgegeven dan in de {elapsed}{" "}
          dagen ervoor. Interne overschrijvingen tellen niet mee.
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
    </div>
  );
}
