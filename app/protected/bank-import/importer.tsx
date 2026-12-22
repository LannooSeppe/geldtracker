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
import { Pictures } from "./pictures";

const currency = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});
const money = (n: number) => currency.format(n / 100);
const decimal = (n: number | null) =>
  n === null ? "" : (n / 100).toFixed(2).replace(".", ",");
const field =
  "mt-1 h-11 w-full min-w-0 rounded-xl border bg-background px-2 text-base";
const card =
  "min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6";
const primary =
  "block w-full rounded-xl bg-primary p-3 text-center font-semibold text-primary-foreground disabled:opacity-50";
type Props = Omit<Context, "history"> & { today: string };

export function Importer({ accounts, labels, fixed, today }: Props) {
  const [account, setAccount] = useState("");
  const [state, setState] = useState<Snapshot | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [bank, setBank] = useState("");
  const [balances, setBalances] = useState<(number | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [revision, setRevision] = useState(0);
  const selected = accounts.find((a) => a.id === account);
  const others = accounts.filter((a) => a.id !== account);
  const ctx = {
    accounts: others,
    labels,
    fixed,
    history: state?.history ?? [],
  };
  const info = rows.map((row) => inspect(row, rows, ctx));
  const links = rows.filter((r) => r.choice.startsWith("link:"));
  const added = rows.filter((r) => r.choice === "add" || r.choice === "move");
  const total = added.reduce((n, r) => n + (r.cents || 0), 0);
  const projected = (state?.balance || 0) + total;
  const target = parseAmountCents(bank);
  const count = added.length + links.length;
  const invalid = rows.some(
    (r, i) =>
      r.choice &&
      (info[i].blocked ||
        !r.cents ||
        Math.abs(r.cents) > 2147483647 ||
        !r.date ||
        !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
        r.date > today ||
        !r.description.trim() ||
        (r.choice === "add" && !r.category.trim()) ||
        (r.choice === "move" && !r.other) ||
        (r.choice.startsWith("link:") &&
          (!info[i].candidates.some(
            (b) => !b.alias && "link:" + b.id === r.choice,
          ) ||
            links.filter((l) => l.choice === r.choice).length > 1))),
  );
  function change(index: number, patch: Partial<Row>) {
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
    setState(null);
    setRows([]);
    setAccount("");
    setDone("");
    setMessage("");
    setBank("");
    setBalances([]);
  }
  async function save() {
    if (!state || busy || invalid || !count) return;
    setBusy(true);
    setMessage("");
    try {
      const error = await confirmImport({
        account,
        version: state.version,
        rows: rows
          .filter((r) => r.choice)
          .map((r) => ({
            date: r.date,
            cents: r.cents,
            description: r.description,
            category: r.category,
            ref: r.ref,
            alias: r.description,
            other: r.choice === "move" ? r.other : null,
            link: r.choice.startsWith("link:") ? r.choice.slice(5) : null,
          })),
      });
      if (error) return setMessage(error);
      setDone(
        added.length +
          " toegevoegd · " +
          links.length +
          " gekoppeld · " +
          (rows.length - count) +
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
                setRows(prepare(input, ctx));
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

  const fresh = info.filter((v) => v.reason === "Nieuw").length;
  const known = info.filter((v) => v.hit).length;
  const excluded = info.filter((v) => v.blocked && !v.hit).length;
  return (
    <>
      <section className={card}>
        <p className="text-sm font-semibold text-primary">
          3 · Controleer {selected?.name}
        </p>
        <h2 className="text-2xl font-bold">{rows.length} regels gelezen</h2>
        <p>
          {fresh} nieuw · {known} herkend ·{" "}
          {rows.length - known - fresh - excluded} na te kijken
          {excluded > 0 && " · " + excluded + " uitgesloten"}
        </p>
        <p className="text-sm text-muted-foreground">
          Controleer datum, teken, bedrag en label. Na een correctie kies je de
          actie opnieuw. Alleen gekozen regels worden verwerkt. Koppelen bewaart
          de bestaande boeking met alle bonartikelen.
        </p>
        <button
          disabled={busy}
          onClick={() => setRows(rows.map((r) => ({ ...r, choice: "" })))}
          className="text-sm underline"
        >
          Selectie wissen
        </button>
      </section>
      <datalist id="bank-labels">
        {labels.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      {rows.map((r, i) => {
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
        const incoming = (r.cents ?? 0) > 0;
        const matches = hit
          ? [hit, ...candidates.filter((b) => b !== hit)]
          : candidates;
        return (
          <fieldset
            disabled={busy}
            key={revision + "-" + i}
            className={
              card + (move ? " border-indigo-400 bg-indigo-500/10" : "")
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
                {r.date} · {r.description}{" "}
                {r.cents !== null && r.status !== "foreign" && money(r.cents)} ·
                overgeslagen
              </p>
            ) : (
              <>
                <label className="block text-sm">
                  Omschrijving
                  <input
                    className={field}
                    value={r.description}
                    maxLength={180}
                    onChange={(e) =>
                      change(i, { description: e.target.value, choice: "" })
                    }
                  />
                </label>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <label className="min-w-0">
                    Datum
                    <input
                      type="date"
                      className={field}
                      value={r.date || ""}
                      max={today}
                      onChange={(e) =>
                        change(i, { date: e.target.value, choice: "" })
                      }
                    />
                  </label>
                  <label className="min-w-0">
                    Bedrag (€)
                    <input
                      className={field}
                      inputMode="decimal"
                      defaultValue={decimal(
                        r.cents === null ? null : Math.abs(r.cents),
                      )}
                      onChange={(e) => {
                        const n = parseAmountCents(e.target.value, {
                          allowNegative: false,
                        });
                        change(i, {
                          cents: n === null ? null : incoming ? n : -n,
                          choice: "",
                        });
                      }}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {["Uitgave", "Inkomst"].map((label, j) => (
                    <button
                      type="button"
                      key={label}
                      disabled={!r.cents}
                      aria-pressed={!!r.cents && incoming === !!j}
                      className="min-h-11 rounded-xl border aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
                      onClick={() =>
                        change(i, {
                          cents: r.cents
                            ? Math.abs(r.cents) * (j ? 1 : -1)
                            : null,
                          choice: "",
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
                        {b.date} · {b.description} · {money(b.cents)}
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
                    aria-label="Actie"
                    className={field}
                    value={r.choice}
                    onChange={(e) => change(i, { choice: e.target.value })}
                  >
                    <option value="">Overslaan</option>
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
                          Koppelen · {b.date} · {b.description}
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
                </label>
                {move && (
                  <>
                    <label className="block text-sm">
                      {incoming ? "Van rekening" : "Naar rekening"}
                      <select
                        className={field}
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
                      value={r.category}
                      maxLength={100}
                      onChange={(e) => change(i, { category: e.target.value })}
                    />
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
          {rows.length - count} overslaan
        </p>
        {invalid && (
          <p role="alert">
            Controleer datum, bedrag, label en tegenrekening bij de
            geselecteerde regels.
          </p>
        )}
        {message && <p role="alert">{message}</p>}
        <button
          disabled={!count || !!invalid || busy}
          className={primary}
          onClick={save}
        >
          {busy ? "Even geduld…" : "Bevestigen en verwerken (" + count + ")"}
        </button>
        <div className="flex flex-wrap justify-between gap-3 text-sm underline">
          <button
            onClick={() => {
              setRevision((v) => v + 1);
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
