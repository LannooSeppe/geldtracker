"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, CheckCircle2 } from "lucide-react";
import { parseAmountCents } from "../actions/parse-amount-cents";
import { confirmImport, snapshot } from "./confirm";
import {
  inspect,
  prepare,
  type Context,
  type Row,
  type Snapshot,
} from "./match";
import { displayDate } from "./bank-date";
import { Pictures } from "./pictures";

const currency = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});
const money = (n: number) => currency.format(n / 100);
const decimal = (n: number | null) =>
  n === null ? "" : (n / 100).toFixed(2).replace(".", ",");
const field =
  "mt-1 h-11 w-full min-w-0 rounded-xl border bg-background px-2 text-base aria-invalid:border-red-500";
const card =
  "min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6";
const primary =
  "block w-full rounded-xl bg-primary p-3 text-center font-semibold text-primary-foreground disabled:opacity-50";
type Props = Omit<Context, "history"> & { today: string; rules: {pattern:string;category:string}[] };

type Field =
  "date" | "description" | "amount" | "choice" | "category" | "other";
type Errors = Partial<Record<Field, string>>;
type Draft = Row & {
  amountText?: string;
  credit?: boolean;
  processed?: boolean;
};

function rowErrors(
  r: Draft,
  info: ReturnType<typeof inspect>,
  rows: Draft[],
  today: string,
  others: Props["accounts"],
) {
  const errors: Errors = {};
  if (!r.choice || r.processed) return errors;
  if (info.blocked) errors.choice = info.blocked;
  if (!r.description.trim()) errors.description = "Vul een omschrijving in.";
  else if (r.description.trim().length > 180)
    errors.description = "Gebruik maximaal 180 tekens.";
  const date = new Date((r.date || "") + "T00:00:00Z");
  if (
    !r.date ||
    r.date < "0001-01-01" ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== r.date
  )
    errors.date = "Kies een geldige datum.";
  else if (r.date > today) errors.date = "De datum ligt in de toekomst.";
  if (!r.cents || !Number.isSafeInteger(r.cents))
    errors.amount = "Vul een bedrag boven € 0 in met maximaal 2 decimalen.";
  else if (Math.abs(r.cents) > 2147483647)
    errors.amount = "Maximaal € 21.474.836,47.";
  if (r.choice === "add" && !r.category.trim())
    errors.category = "Kies een label of vul er een in.";
  if (r.choice === "move" && !others.some((a) => a.id === r.other))
    errors.other = "Kies de andere rekening.";
  if (r.choice.startsWith("link:")) {
    if (!info.candidates.some((b) => !b.alias && "link:" + b.id === r.choice))
      errors.choice = "Deze koppeling past niet meer. Kies opnieuw.";
    else if (rows.some((b) => b !== r && b.choice === r.choice))
      errors.choice = "Deze boeking is al bij een andere regel gekozen.";
  }
  return errors;
}

export function Importer({ accounts, labels, fixed, today, rules }: Props) {
  const [account, setAccount] = useState("");
  const [state, setState] = useState<Snapshot | null>(null);
  const [rows, setRows] = useState<Draft[]>([]);
  const [bank, setBank] = useState("");
  const [balances, setBalances] = useState<(number | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [saved, setSaved] = useState({ added: 0, linked: 0 });
  const selected = accounts.find((a) => a.id === account);
  const others = accounts.filter((a) => a.id !== account);
  const ctx = {
    accounts: others,
    labels,
    fixed,
    history: state?.history ?? [],
  };
  const info = rows.map((row) => inspect(row, rows, ctx));
  const errors = rows.map((r, i) => rowErrors(r, info[i], rows, today, others));
  const failed = errors.map((e) => Object.keys(e).length > 0);
  const first = failed.indexOf(true);
  const errorCount = failed.filter(Boolean).length;
  const filtering = onlyErrors && errorCount > 0;
  const valid = rows.filter((r, i) => r.choice && !failed[i] && !r.processed);
  const links = valid.filter((r) => r.choice.startsWith("link:"));
  const added = valid.filter((r) => r.choice === "add" || r.choice === "move");
  const remaining = rows.filter((r) => !r.processed).length;
  const processed = saved.added + saved.linked;
  const count = valid.length;
  function jump() {
    const el = document.querySelector<HTMLElement>(
      '[data-bank-row="' + first + '"] [aria-invalid="true"]',
    );
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  }
  const controls = errorCount > 0 && (
    <div className="space-y-2 rounded-2xl border border-red-500/60 bg-red-500/5 p-3 text-sm">
      <p role="alert" className="font-semibold text-red-800 dark:text-red-300">
        {errorCount === 1
          ? "1 regel met fouten"
          : errorCount + " regels met fouten"}{" "}
        · {count} geldig
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          className="min-h-11 rounded-xl border bg-card px-3 font-medium"
          onClick={jump}
        >
          Ga naar eerste fout
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={filtering}
          className="min-h-11 rounded-xl border bg-card px-3 aria-pressed:bg-accent"
          onClick={() => {
            setEditing(null);
            setOnlyErrors(!filtering);
            if (!filtering) requestAnimationFrame(jump);
          }}
        >
          {filtering ? "Alle regels tonen" : "Alleen fouten tonen"}
        </button>
      </div>
      {filtering && <p>Geldige regels blijven geselecteerd.</p>}
    </div>
  );
  const total = added.reduce((n, r) => n + (r.cents || 0), 0);
  const projected = (state?.balance || 0) + total;
  const target = parseAmountCents(bank);
  function change(index: number, patch: Partial<Draft>) {
    if (!errorCount) setOnlyErrors(false);
    setMessage("");
    setRows((old) => old.map((r, j) => (index === j ? { ...r, ...patch } : r)));
  }
  async function load(refresh = false) {
    setBusy(true);
    setMessage("");
    try {
      const data = await snapshot(account);
      if (!data)
        return setMessage(
          "Vergelijken lukt niet. Controleer of de Supabase-migratie voor bankimport is uitgevoerd.",
        );
      setState(data);
      setNeedsRefresh(false);
      setOnlyErrors(false);
      if (refresh) {
        setRows(rows.map((r) => ({ ...r, choice: "" })));
        setMessage(
          "Vergelijking vernieuwd. Kies opnieuw welke regels je bevestigt.",
        );
      }
    } catch {
      setMessage("Verbinding mislukt. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setOnlyErrors(false);
    setSaved({ added: 0, linked: 0 });
    setEditing(null);
    setNeedsRefresh(false);
    setState(null);
    setRows([]);
    setAccount("");
    setDone("");
    setMessage("");
    setBank("");
    setBalances([]);
  }
  async function save(partial = false) {
    if (
      !state ||
      busy ||
      needsRefresh ||
      (errorCount > 0 && !partial) ||
      !count
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const error = await confirmImport({
        account,
        version: state.version,
        rows: valid.map((r) => ({
          date: r.date,
          cents: r.cents,
          description: r.description,
          category: r.choice === "add" ? r.category : "",
          ref: r.ref,
          alias: r.description,
          other: r.choice === "move" ? r.other : null,
          link: r.choice.startsWith("link:") ? r.choice.slice(5) : null,
        })),
      });
      if (error) return setMessage(error);
      if (errorCount) {
        // Never allow committed rows to be submitted again, even if the refresh fails.
        setSaved({
          added: saved.added + added.length,
          linked: saved.linked + links.length,
        });
        setRows(
          rows.map((r) =>
            valid.includes(r) ? { ...r, processed: true, choice: "" } : r,
          ),
        );
        setOnlyErrors(true);
        setEditing(null);
        setNeedsRefresh(true);
        window.scrollTo(0, 0);
        const next = await snapshot(account).catch(() => null);
        if (next) {
          setState(next);
          setNeedsRefresh(false);
        } else
          setMessage(
            "Verwerking gelukt. Vernieuw de vergelijking om verder te gaan.",
          );
        return;
      }
      setDone(
        saved.added +
          added.length +
          " toegevoegd · " +
          (saved.linked + links.length) +
          " gekoppeld · " +
          (remaining - count) +
          " overgeslagen",
      );
      setRows([]);
      setState(null);
    } catch {
      setMessage(
        "Geen bevestiging ontvangen. Vernieuw eerst de vergelijking om je boekingen te controleren.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <section className={card}>
        <CheckCircle2 className="text-emerald-500" size={32} />
        <h2 className="text-xl font-bold">Import bevestigd</h2>
        <p>{done}</p>
        <Link
          href={"/protected/transactions?account=" + account}
          className={primary}
        >
          Transacties bekijken
        </Link>
        <button onClick={reset} className="w-full p-2">
          Nieuwe reeks
        </button>
      </section>
    );
  if (!state || !rows.length)
    return (
      <section className={card}>
        <h2 className="font-semibold">
          {state
            ? "2 · Screenshots van " + selected?.name
            : "1 · Kies je rekening"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Gebruik per reeks één eurorekening. Neem de datumkoppen mee en laat
          gerust enkele bekende betalingen in beeld.
        </p>
        {!state ? (
          <>
            <select
              aria-label="Rekening"
              className={field}
              disabled={busy}
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            >
              <option value="">Kies een rekening</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              className={primary}
              disabled={!account || busy}
              onClick={() => load()}
            >
              {busy ? "Boekingen ophalen…" : "Verder"}
            </button>
          </>
        ) : (
          <>
            <Pictures
              onReady={(input, values) => {
                setRows(prepare(input, {...ctx,rules}));
                setBalances(values);
                const first = values.find((v) => v !== null);
                setBank(decimal(first ?? null));
                window.scrollTo(0, 0);
              }}
            />
            <button onClick={reset} className="py-2 text-sm underline">
              Annuleren en beelden wissen
            </button>
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </section>
    );

  const activeInfo = info.filter((_, i) => !rows[i].processed);
  const fresh = activeInfo.filter((v) => v.reason === "Nieuw").length;
  const known = activeInfo.filter((v) => v.hit).length;
  const excluded = activeInfo.filter((v) => v.blocked && !v.hit).length;
  return (
    <>
      <section className={card}>
        <p className="text-sm font-semibold text-primary">
          3 · Controleer {selected?.name}
        </p>
        <h2 className="text-2xl font-bold">
          {processed
            ? remaining + " regels over"
            : rows.length + " regels gelezen"}
        </h2>
        <p>
          {fresh} nieuw · {known} herkend ·{" "}
          {remaining - known - fresh - excluded} na te kijken
          {excluded > 0 && " · " + excluded + " uitgesloten"}
        </p>
        <p className="text-sm text-muted-foreground">
          Datums staan in dag/maand/jaar. Zonder jaartal gebruiken we{" "}
          {today.slice(0, 4)}. Controleer datum, teken, bedrag en label. Alleen
          gekozen regels worden verwerkt. Koppelen bewaart de bestaande boeking
          met alle bonartikelen.
        </p>
        <button
          disabled={busy}
          onClick={() => setRows(rows.map((r) => ({ ...r, choice: "" })))}
          className="text-sm underline"
        >
          Selectie wissen
        </button>
        {processed > 0 && (
          <p role="status" className="rounded-xl bg-accent p-3">
            {saved.added} toegevoegd · {saved.linked} gekoppeld. De overige
            regels kun je hier nog corrigeren.
          </p>
        )}
        {controls}
      </section>
      <datalist id="bank-labels">
        {labels.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      {rows.map((r, i) => {
        if (r.processed) return null;
        const err = errors[i];
        const attr = (name: Field) => ({
          "aria-invalid": !!err[name],
          "aria-describedby": err[name] ? "bank-" + i + "-" + name : undefined,
        });
        const warning = (name: Field) =>
          err[name] && (
            <span
              id={"bank-" + i + "-" + name}
              className="mt-1 block text-xs font-medium text-red-800 dark:text-red-300"
            >
              {err[name]}
            </span>
          );
        const {
          blocked,
          reason,
          hit,
          candidates,
          fixed: cost,
          internal,
        } = info[i];
        const move = r.choice === "move";
        const other = others.find((a) => a.id === r.other);
        const incoming = r.credit ?? (r.cents ?? 0) > 0;
        const matches = hit
          ? [hit, ...candidates.filter((b) => b !== hit)]
          : candidates;
        return (
          <fieldset
            disabled={busy}
            key={i}
            data-bank-row={i}
            hidden={filtering && !failed[i] && editing !== i}
            onFocusCapture={() => setEditing(i)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setEditing(null);
            }}
            className={
              card +
              (failed[i]
                ? " border-red-500 ring-1 ring-red-500"
                : move
                  ? " border-indigo-400 bg-indigo-500/10"
                  : "")
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Beeld {r.source} · regel {i + 1}
              </span>
              <strong
                className={
                  "rounded-full px-3 py-1.5 " +
                  (reason === "Nieuw"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : hit
                      ? "bg-muted"
                      : "bg-amber-500/15 text-amber-800 dark:text-amber-200")
                }
              >
                {reason}
              </strong>
            </div>
            {blocked ? (
              <p className="break-words">
                {displayDate(r.date)} · {r.description}{" "}
                {r.cents !== null && r.status !== "foreign" && money(r.cents)} ·
                overgeslagen
              </p>
            ) : (
              <>
                <label className="block text-sm">
                  Omschrijving
                  <input
                    className={field}
                    {...attr("description")}
                    value={r.description}
                    maxLength={180}
                    onChange={(e) => change(i, { description: e.target.value })}
                  />
                  {warning("description")}
                </label>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <label className="min-w-0">
                    Datum
                    <span
                      className={
                        "relative mt-1 flex h-11 items-center rounded-xl border bg-background px-2 tabular-nums focus-within:ring-2 focus-within:ring-primary " +
                        (err.date ? "border-red-500" : "")
                      }
                    >
                      <span aria-hidden="true">{displayDate(r.date)}</span>
                      <input
                        {...attr("date")}
                        type="date"
                        className="calendar-field-input"
                        value={r.date || ""}
                        max={today}
                        onChange={(e) => change(i, { date: e.target.value })}
                      />
                    </span>
                    {warning("date")}
                  </label>
                  <label className="min-w-0">
                    Bedrag (€)
                    <input
                      className={field}
                      {...attr("amount")}
                      inputMode="decimal"
                      value={
                        r.amountText ??
                        decimal(r.cents === null ? null : Math.abs(r.cents))
                      }
                      onChange={(e) => {
                        const n = parseAmountCents(e.target.value, {
                          allowNegative: false,
                        });
                        change(i, {
                          cents: n === null ? null : incoming ? n : -n,
                          amountText: e.target.value,
                          credit: incoming,
                        });
                      }}
                    />
                    {warning("amount")}
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {["Uitgave", "Inkomst"].map((label, j) => (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={incoming === !!j}
                      className="min-h-11 rounded-xl border aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
                      onClick={() =>
                        change(i, {
                          cents: r.cents
                            ? Math.abs(r.cents) * (j ? 1 : -1)
                            : null,
                          credit: !!j,
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {cost && (
                  <p className="break-words text-sm">
                    Controleer vaste kost {cost.description} ·{" "}
                    {money(cost.amount_cents)}. Een losse boeking vervangt de
                    planning niet.
                  </p>
                )}
                {internal && (
                  <p className="text-sm">
                    Mogelijk tussen eigen rekeningen. Controleer beide
                    rekeningen.
                  </p>
                )}
                {!!matches.length && (
                  <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
                    {matches.map((b) => (
                      <p key={b.id} className="break-words">
                        {displayDate(b.date)} · {b.description} ·{" "}
                        {money(b.cents)}
                        {b.receipt ? " · bon" : ""}
                        {b.fixed ? " · vaste kost" : ""}
                        {b.transfer ? " · intern" : ""}
                        {b.alias ? " · gekoppeld" : ""}
                      </p>
                    ))}
                  </div>
                )}
                {r.description !== r.original && (
                  <p className="break-words text-xs text-muted-foreground">
                    Gelezen als {r.original}
                  </p>
                )}
                <label className="block text-sm">
                  Actie
                  <select
                    {...attr("choice")}
                    aria-label="Actie"
                    className={field}
                    value={r.choice}
                    onChange={(e) => change(i, { choice: e.target.value })}
                  >
                    <option value="">Overslaan</option>
                    {r.choice.startsWith("link:") && err.choice && (
                      <option value={r.choice}>Koppeling controleren</option>
                    )}
                    {matches
                      .filter((b) => !b.alias)
                      .map((b) => (
                        <option
                          key={b.id}
                          value={"link:" + b.id}
                          disabled={links.some(
                            (l) => l !== r && l.choice === "link:" + b.id,
                          )}
                        >
                          Koppelen · {displayDate(b.date)} · {b.description}
                        </option>
                      ))}
                    <option value="add">
                      {reason === "Nieuw"
                        ? "Toevoegen"
                        : "Toch apart toevoegen"}
                    </option>
                    {!!others.length && (
                      <option value="move">Interne overschrijving</option>
                    )}
                  </select>
                  {warning("choice")}
                </label>
                {move && (
                  <>
                    <label className="block text-sm">
                      {incoming ? "Van rekening" : "Naar rekening"}
                      <select
                        className={field}
                        {...attr("other")}
                        value={r.other}
                        onChange={(e) => change(i, { other: e.target.value })}
                      >
                        <option value="">Kies rekening</option>
                        {others.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      {warning("other")}
                    </label>
                    {other && (
                      <p className="break-words text-sm">
                        <ArrowRightLeft size={16} className="mr-2 inline" />
                        {incoming ? other.name : selected?.name} →{" "}
                        {incoming ? selected?.name : other.name}
                      </p>
                    )}
                  </>
                )}
                {r.choice === "add" && (
                  <label className="block text-sm">
                    Label
                    <input
                      list="bank-labels"
                      className={field}
                      {...attr("category")}
                      value={r.category}
                      maxLength={100}
                      onChange={(e) => change(i, { category: e.target.value })}
                    />
                    {warning("category")}
                  </label>
                )}
              </>
            )}
          </fieldset>
        );
      })}
      <fieldset disabled={busy} className={card}>
        <h2 className="text-lg font-bold">Saldo controleren</h2>
        <div className="space-y-2 text-sm tabular-nums">
          {[
            ["Geldtracker", state.balance],
            ["Wijziging", total],
            ["Na import", projected],
          ].map(([label, n]) => (
            <p key={label} className="flex flex-wrap justify-between gap-2">
              <span>{label}</span>
              <strong>{money(Number(n))}</strong>
            </p>
          ))}
        </div>
        <label className="block text-sm">
          Geboekt banksaldo (€) · optioneel
          <input
            className={field}
            placeholder="Bijv. 1234,56"
            value={bank}
            onChange={(e) => setBank(e.target.value)}
          />
        </label>
        {balances.map(
          (b, i) =>
            b !== null && (
              <button
                className="mr-2 rounded-xl border p-2 text-sm"
                key={i}
                onClick={() => setBank(decimal(b))}
              >
                Beeld {i + 1} · {money(b)}
              </button>
            ),
        )}
        {bank && (
          <p role="status" className="rounded-xl bg-accent p-3 font-semibold">
            {target === null
              ? "Ongeldig banksaldo"
              : target === projected
                ? "Saldo komt overeen"
                : "Bank min Geldtracker " + money(target - projected)}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Vergelijk dezelfde peildatum. Geldtracker telt alle ingevoerde
          transacties mee, ook toekomstige. Een verschil wordt nooit automatisch
          geboekt.
        </p>
        <p>
          {added.length} toevoegen · {links.length} koppelen ·{" "}
          {remaining - count - errorCount} overslaan
        </p>
        {controls}
        {errorCount > 0 && (
          <p className="text-sm">
            Het saldo telt alleen geldige regels mee. Regels met fouten blijven
            na verwerking beschikbaar in dit scherm.
          </p>
        )}
        {message && <p role="alert">{message}</p>}
        <button
          disabled={!count || errorCount > 0 || busy || needsRefresh}
          className={primary}
          onClick={() => save()}
        >
          {busy
            ? "Even geduld…"
            : "Bevestigen en verwerken (" + (count + errorCount) + ")"}
        </button>
        {errorCount > 0 && count > 0 && (
          <button
            className={primary}
            disabled={busy || needsRefresh}
            onClick={() => save(true)}
          >
            Alleen geldige regels verwerken ({count})
          </button>
        )}
        <div className="flex flex-wrap justify-between gap-3 text-sm underline">
          <button
            onClick={() => {
              load(true);
            }}
          >
            Vergelijking vernieuwen
          </button>
          <button onClick={reset}>Import wissen</button>
        </div>
      </fieldset>
    </>
  );
}
