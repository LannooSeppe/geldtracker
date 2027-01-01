"use client";

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ChevronDown, ChevronRight, PartyPopper, RefreshCw, TriangleAlert } from "lucide-react";
import { AccountIcon } from "@/features/accounts/account-icon";
import { laterBookings, type BalanceChange } from "@/features/accounts/bank-balance";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { BalancePanel, type ExtraBalance } from "./balance-panel";
import { confirmImport, snapshot, undoBalances } from "./confirm";
import { card, decimal, money, primary, rowErrors, type Draft, type ImportAccount } from "./draft";
import { findAccount, inspectAll, prepare, type Context, type Level, type Snapshot } from "./match";
import { CsvPicker } from "./csv-picker";
import { MissingLabels } from "./missing-labels";
import { Pictures, type Input, type Screen } from "./pictures";
import { RowCard } from "./row-card";
import { Steps } from "./steps";

type Props = {
  accounts: ImportAccount[];
  labels: string[];
  fixed: Context["fixed"];
  rules: NonNullable<Context["rules"]>;
  today: string;
  start?: string;
};
const batchLimit = 150;
const pageSize = 40;
type Done = { added: number; linked: number; skipped: number; changes: BalanceChange[]; failed: string[] };

const groups: { level: Level; title: string; text: string }[] = [
  { level: "check", title: "Even nakijken", text: "Hier twijfelt de app. Kies per regel wat klopt." },
  { level: "new", title: "Nieuw", text: "Deze betalingen worden toegevoegd. Tik op een regel om iets te wijzigen." },
  { level: "known", title: "Al geboekt", text: "Deze worden niet opnieuw geboekt. De app onthoudt wel de naam van je bank." },
  { level: "skip", title: "Overgeslagen", text: "Reservaties en regels die al op een ander beeld staan." },
];

export function Importer({ accounts, labels, fixed, today, rules, start }: Props) {
  const [account, setAccount] = useState("");
  const [state, setState] = useState<Snapshot | null>(null);
  const [scanned, setScanned] = useState(false);
  const [rows, setRows] = useState<Draft[]>([]);
  const [bank, setBank] = useState("");
  const [auto, setAuto] = useState(true);
  const [options, setOptions] = useState<number[]>([]);
  const [extras, setExtras] = useState<ExtraBalance[]>([]);
  const [mismatch, setMismatch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [openRows, setOpenRows] = useState<number[]>([]);
  const [closed, setClosed] = useState<Level[]>(["known", "skip"]);
  const [shown, setShown] = useState(pageSize);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [saved, setSaved] = useState({ added: 0, linked: 0 });

  const selected = accounts.find((a) => a.id === account);
  const others = useMemo(() => accounts.filter((a) => a.id !== account), [accounts, account]);
  const ctx = useMemo<Context>(
    () => ({ accounts: others, labels, fixed, rules, history: state?.history ?? [] }),
    [others, labels, fixed, rules, state],
  );
  const info = useMemo(() => inspectAll(rows, ctx), [rows, ctx]);
  const errors = rows.map((r, i) => rowErrors(r, info[i], rows, today, others));
  const failed = errors.map((e) => Object.keys(e).length > 0);
  // Missing labels are asked in one place above the list, so these lines stay closed.
  const mustOpen = errors.map((e) => Object.keys(e).some((name) => name !== "category"));
  const errorCount = failed.filter(Boolean).length;
  // The database takes at most 150 lines at once, so a long file is saved in parts.
  const chosenRows = rows.filter((r, i) => r.choice && !failed[i] && !r.processed);
  const valid = chosenRows.slice(0, batchLimit);
  const more = chosenRows.length - valid.length;
  const links = valid.filter((r) => r.choice.startsWith("link:"));
  const added = valid.filter((r) => !r.choice.startsWith("link:"));
  const remaining = rows.filter((r) => !r.processed).length;
  const count = valid.length;

  const target = bank.trim() ? parseAmountCents(bank) : null;
  const later = laterBookings(state?.history ?? [], today);
  const chosen = extras.filter((e) => e.on && e.account);
  const clash = new Set(chosen.map((e) => e.account)).size !== chosen.length;
  const balances = [
    ...(auto && target !== null ? [{ account, cents: target }] : []),
    ...chosen.map((e) => ({ account: e.account, cents: e.found.cents })),
  ];
  const badBank = auto && !!bank.trim() && target === null;

  function change(index: number, patch: Partial<Draft>) {
    setMessage("");
    setRows((old) => old.map((r, j) => (index === j ? { ...r, ...patch } : r)));
  }
  function jump() {
    const index = failed.indexOf(true);
    const place = rows.slice(0, index).filter((r) => r.group === rows[index].group && !r.processed).length;
    flushSync(() => {
      setShown((old) => Math.max(old, place + 1));
      setOpenRows((old) => (old.includes(index) ? old : [...old, index]));
    });
    const el = document.querySelector<HTMLElement>('[data-bank-row="' + index + '"] [aria-invalid="true"]');
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: "instant" });
  }
  async function load(id: string) {
    setBusy(true);
    setMessage("");
    setAccount(id);
    try {
      const data = await snapshot(id);
      if (!data) return setMessage("Je boekingen konden niet worden opgehaald. Probeer opnieuw.");
      setState(data);
    } catch {
      setMessage("Verbinding mislukt. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setBusy(true);
    setMessage("");
    try {
      const data = await snapshot(account);
      if (!data) return setMessage("Vergelijken lukt niet. Probeer opnieuw.");
      setState(data);
      setNeedsRefresh(false);
      const next = rows.map((r) => ({ ...r, choice: "" }));
      const fresh = inspectAll(next, { ...ctx, history: data.history });
      setRows(next.map((r, i) => ({ ...r, group: fresh[i].level })));
      setMessage("Vergelijking vernieuwd. Kies opnieuw wat je wilt verwerken.");
    } catch {
      setMessage("Verbinding mislukt. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }
  function ready(input: Input[], screens: Screen[]) {
    const prepared = prepare(input, ctx);
    const levels = inspectAll(prepared, ctx);
    setRows(prepared.map((r, i) => ({ ...r, group: levels[i].level })));

    const found = screens.flatMap((s) => s.accounts);
    const placed = found.map((f) => ({ found: f, own: findAccount(f, accounts) }));
    const values = [...new Set([
      ...screens.flatMap((s) => (s.balance === null ? [] : [s.balance])),
      ...placed.filter((p) => p.own?.id === account).map((p) => p.found.cents),
    ])];
    setOptions(values);
    setBank(values.length === 1 ? decimal(values[0]) : "");
    const list = new Map<string, ExtraBalance>();
    for (const { found: f, own } of placed) {
      // The balance above the chosen list already belongs to the chosen account.
      if (own?.id === account || (!own && values.includes(f.cents))) continue;
      list.set((own?.id ?? f.name) + ":" + f.cents, { found: f, account: own?.id ?? "", on: !!own });
    }
    const unique = [...list.values()];
    setExtras(unique.map((e) =>
      unique.some((o) => o !== e && o.account && o.account === e.account) ? { ...e, on: false } : e));
    const wrong = screens.find((s) => s.rows.length && s.accounts.length === 1 &&
      (findAccount(s.accounts[0], accounts)?.id ?? account) !== account);
    setMismatch(wrong ? wrong.accounts[0].name : "");
    setScanned(true);
    window.scrollTo(0, 0);
  }
  function reset() {
    setSaved({ added: 0, linked: 0 });
    setOpenRows([]);
    setClosed(["known", "skip"]);
    setShown(pageSize);
    setNeedsRefresh(false);
    setState(null);
    setScanned(false);
    setRows([]);
    setAccount("");
    setDone(null);
    setMessage("");
    setMismatch("");
    setBank("");
    setAuto(true);
    setOptions([]);
    setExtras([]);
  }
  async function save() {
    const partial = errorCount > 0 || more > 0;
    if (!state || busy || needsRefresh || clash || badBank || (!count && (partial || !balances.length))) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await confirmImport({
        account,
        version: state.version,
        // Balances wait until every line is done, otherwise a later line would change them again.
        balances: partial ? [] : balances,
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
      if (result.error !== null) return setMessage(result.error);
      const totals = { added: saved.added + added.length, linked: saved.linked + links.length };
      if (partial) {
        // Never allow committed rows to be submitted again, even if the refresh fails.
        setSaved(totals);
        setRows(rows.map((r) => (valid.includes(r) ? { ...r, processed: true, choice: "" } : r)));
        setNeedsRefresh(true);
        window.scrollTo(0, 0);
        const next = await snapshot(account).catch(() => null);
        if (next) {
          setState(next);
          setNeedsRefresh(false);
        } else setMessage("Verwerking gelukt. Vernieuw de vergelijking om verder te gaan.");
        return;
      }
      setDone({ ...totals, skipped: remaining - count, changes: result.changes.filter((c) => c.before !== c.after), failed: result.failed });
      setRows([]);
      setState(null);
      window.scrollTo(0, 0);
    } catch {
      setNeedsRefresh(true);
      setMessage("Geen bevestiging ontvangen. Vernieuw eerst de vergelijking om je boekingen te controleren.");
    } finally {
      setBusy(false);
    }
  }
  async function undo() {
    if (!done) return;
    setBusy(true);
    setMessage("");
    try {
      if (await undoBalances(done.changes)) {
        setDone({ ...done, changes: [] });
        setMessage("De saldo's zijn teruggezet. Je boekingen blijven staan.");
      } else setMessage("Niet alles kon worden teruggezet. Controleer je rekeningen.");
    } catch {
      setMessage("Verbinding mislukt. Probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? "Rekening";

  if (done)
    return (
      <>
        <Steps current={4} />
        <section className={card + " text-center"}>
          <PartyPopper aria-hidden="true" className="mx-auto text-primary" size={40} />
          <h2 className="text-2xl font-bold">Je rekening is bijgewerkt</h2>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {[["Toegevoegd", done.added], ["Gekoppeld", done.linked], ["Overgeslagen", done.skipped]].map(([label, n]) => (
              <div key={label} className="flex min-w-0 flex-col-reverse rounded-2xl bg-muted p-3">
                <dt className="break-words text-xs text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-bold">{n}</dd>
              </div>
            ))}
          </dl>
          {done.changes.length > 0 && (
            <div className="space-y-2 rounded-2xl border p-3 text-left text-sm">
              <h3 className="font-semibold">Aangepaste saldo&apos;s</h3>
              {done.changes.map((c) => (
                <p key={c.account} className="flex flex-wrap justify-between gap-2">
                  <span className="min-w-0 break-words">{nameOf(c.account)}</span>
                  <strong className="tabular-nums">{money(c.before)} → {money(c.after)}</strong>
                </p>
              ))}
              <button type="button" disabled={busy} onClick={undo} className="min-h-11 underline">Alleen de saldo&apos;s terugzetten</button>
            </div>
          )}
          {done.failed.length > 0 && (
            <p role="alert" className="text-sm">
              Het saldo van {done.failed.map(nameOf).join(", ")} kon niet worden aangepast. Je kunt het zelf invullen bij Rekeningen beheren.
            </p>
          )}
          {message && <p role="status" className="text-sm">{message}</p>}
          <Link href={"/protected/transactions?account=" + account} className={primary}>Transacties bekijken</Link>
          <button type="button" onClick={reset} className="min-h-11 w-full font-medium text-primary">Nog een rekening importeren</button>
        </section>
      </>
    );

  if (!state)
    return (
      <>
        <Steps current={1} />
        <section className={card}>
          <div>
            <h2 className="text-xl font-bold">Welke rekening wil je bijwerken?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Kies de rekening van je screenshots of CSV-bestand.</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {accounts.map((a) => (
              <li key={a.id}>
                <button type="button" disabled={busy} onClick={() => load(a.id)}
                  className={"flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left hover:border-primary hover:bg-accent disabled:opacity-60 " +
                    (a.id === start ? "border-primary" : "")}>
                  <AccountIcon account={a} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold">{a.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {busy && a.id === account ? "Boekingen ophalen…" : a.type === "savings" ? "Spaarrekening" : "Zichtrekening"}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" size={17} className="shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
          {message && <p role="alert">{message}</p>}
        </section>
      </>
    );

  if (!scanned)
    return (
      <>
        <Steps current={2} />
        <section className={card}>
          <div className="flex items-center gap-3">
            {selected && <AccountIcon account={selected} />}
            <div className="min-w-0">
              <h2 className="break-words text-xl font-bold">{selected?.name}</h2>
              <p className="text-sm text-muted-foreground">Nu {money(state.balance)} in Geldtracker</p>
            </div>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Neem bij screenshots de datums en het saldo bovenaan mee in beeld.</li>
            <li>Beelden mogen elkaar overlappen, dubbele regels worden herkend.</li>
            <li>Een screenshot van je rekeningoverzicht werkt alle herkende saldo&apos;s in één keer bij.</li>
          </ul>
          <Pictures onReady={ready} />
        </section>
        <CsvPicker today={today} onReady={ready}
          ownDigits={others.flatMap((a) => (a.digits ? [a.digits] : []))} />
        <button type="button" onClick={reset} className="min-h-11 text-sm underline">Andere rekening kiezen</button>
      </>
    );

  return (
    <>
      <Steps current={3} />
      <section className={card}>
        <div className="flex items-center gap-3">
          {selected && <AccountIcon account={selected} />}
          <div className="min-w-0">
            <h2 className="break-words text-xl font-bold">{selected?.name}</h2>
            <p className="text-sm text-muted-foreground">{rows.length ? remaining + " regels gelezen" : "Alleen saldo's gelezen"}</p>
          </div>
        </div>
        {rows.length > 0 && (
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {(["new", "check", "known"] as const).map((level) => (
              <div key={level} className={"flex flex-col-reverse rounded-2xl p-3 " + (level === "check" ? "bg-amber-500/15" : level === "new" ? "bg-emerald-500/15" : "bg-sky-500/15")}>
                <dt className="text-xs">{level === "new" ? "Nieuw" : level === "check" ? "Nakijken" : "Al geboekt"}</dt>
                <dd className="text-2xl font-bold">{rows.filter((r) => r.group === level && !r.processed).length}</dd>
              </div>
            ))}
          </dl>
        )}
        {mismatch && (
          <p role="alert" className="flex gap-2 rounded-xl border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <TriangleAlert aria-hidden="true" size={18} className="shrink-0" />
            <span>Dit beeld lijkt van {mismatch} te zijn, niet van {selected?.name}. Controleer of je de juiste rekening koos.</span>
          </p>
        )}
        {saved.added + saved.linked > 0 && (
          <p role="status" className="rounded-xl bg-accent p-3 text-sm">
            {saved.added} toegevoegd · {saved.linked} gekoppeld. De overige regels kun je hier nog verbeteren.
          </p>
        )}
      </section>
      <MissingLabels rows={rows} labels={labels} disabled={busy}
        apply={(names, category) => {
          setMessage("");
          setRows((old) => old.map((r) =>
            r.choice === "add" && !r.processed && !r.category.trim() && names.has(r.description) ? { ...r, category } : r));
        }} />

      {groups.map(({ level, title, text }) => {
        const list = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.group === level && !r.processed);
        if (!list.length) return null;
        const open = !closed.includes(level) || list.some(({ i }) => mustOpen[i]);
        return (
          <section key={level} className="min-w-0 space-y-2">
            <button type="button" aria-expanded={open}
              onClick={() => setClosed(closed.includes(level) ? closed.filter((l) => l !== level) : [...closed, level])}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-1 text-left">
              <span className="text-lg font-bold">{title} <span className="font-normal text-muted-foreground">({list.length})</span></span>
              <ChevronDown aria-hidden="true" size={18} className={"text-muted-foreground " + (open ? "rotate-180" : "")} />
            </button>
            {open && (
              <>
                <p className="px-1 text-sm text-muted-foreground">{text}</p>
                <ul className="space-y-2">
                  {list.slice(0, shown).map(({ r, i }) => (
                    <RowCard key={i} row={r} index={i} info={info[i]} errors={errors[i]} disabled={busy}
                      open={openRows.includes(i) || mustOpen[i]}
                      onToggle={() => setOpenRows(openRows.includes(i) ? openRows.filter((n) => n !== i) : [...openRows, i])}
                      change={(patch) => {
                        // Keep a line open while its error is being fixed.
                        if (mustOpen[i] && !openRows.includes(i)) setOpenRows([...openRows, i]);
                        change(i, patch);
                      }}
                      accountName={selected?.name} others={others} labels={labels}
                      taken={rows.filter((o) => o !== r && o.choice.startsWith("link:")).map((o) => o.choice)} />
                  ))}
                </ul>
                {list.length > shown && (
                  <button type="button" onClick={() => setShown(shown + pageSize)}
                    className="min-h-11 w-full rounded-2xl border bg-card px-3 text-sm font-medium hover:bg-accent">
                    Meer regels tonen ({list.length - shown})
                  </button>
                )}
              </>
            )}
          </section>
        );
      })}

      {selected && (
        <BalancePanel account={selected} accounts={accounts} current={state.balance}
          added={added.reduce((n, r) => n + (r.cents || 0), 0)} later={later}
          bank={bank} setBank={setBank} target={target} auto={auto} setAuto={setAuto}
          options={options} extras={extras} setExtras={setExtras} clash={clash}
          waiting={errorCount > 0 || more > 0} disabled={busy} />
      )}

      <section className={card}>
        <p className="text-sm">
          {added.length} toevoegen · {links.length} koppelen · {remaining - count - more - errorCount} overslaan
          {more > 0 && " · daarna nog " + more}
          {!errorCount && !more && balances.length > 0 && " · " + balances.length + (balances.length === 1 ? " saldo" : " saldo's") + " gelijkzetten"}
        </p>
        {errorCount > 0 && (
          <div className="space-y-2 rounded-2xl border border-red-500/60 bg-red-500/5 p-3 text-sm">
            <p role="alert" className="font-semibold text-red-800 dark:text-red-300">
              {mustOpen.some(Boolean) ? (errorCount === 1 ? "1 regel is nog niet in orde" : errorCount + " regels zijn nog niet in orde")
                : errorCount === 1 ? "1 betaling heeft nog geen label" : errorCount + " betalingen hebben nog geen label"}
            </p>
            <button type="button" disabled={busy} className="min-h-11 rounded-xl border bg-card px-3 font-medium" onClick={jump}>Ga naar de eerste regel</button>
          </div>
        )}
        {message && <p role="alert" className="text-sm">{message}</p>}
        <button type="button" className={primary} onClick={save}
          disabled={busy || needsRefresh || clash || badBank || (!count && (errorCount > 0 || !balances.length))}>
          {busy ? "Even geduld…" : more ? "Eerste " + count + " regels verwerken"
            : errorCount ? "Alleen geldige regels verwerken (" + count + ")"
            : count ? "Bevestigen" : "Saldo bijwerken"}
        </button>
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <button type="button" disabled={busy} onClick={refresh} className="flex min-h-11 items-center gap-2 underline">
            <RefreshCw aria-hidden="true" size={15} /> Opnieuw vergelijken
          </button>
          <button type="button" disabled={busy} onClick={reset} className="min-h-11 underline">Import wissen</button>
        </div>
      </section>
    </>
  );
}
