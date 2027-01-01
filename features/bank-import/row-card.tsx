"use client";

import { ArrowRightLeft, ChevronDown, CircleAlert, CircleOff, Link2, Plus } from "lucide-react";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { displayDate } from "./bank-date";
import { card, decimal, field, money, type Draft, type Errors, type Field, type ImportAccount } from "./draft";
import { LabelChoice } from "./label-choice";
import type { Info } from "./match";

const looks = {
  new: { Icon: Plus, tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  check: { Icon: CircleAlert, tone: "bg-amber-500/15 text-amber-800 dark:text-amber-200" },
  known: { Icon: Link2, tone: "bg-sky-500/15 text-sky-800 dark:text-sky-200" },
  skip: { Icon: CircleOff, tone: "bg-muted text-muted-foreground" },
};

export function RowCard({ row: r, index: i, info, errors: err, open, onToggle, change, accountName, others, labels, taken, disabled }: {
  row: Draft;
  index: number;
  info: Info;
  errors: Errors;
  open: boolean;
  onToggle: () => void;
  change: (patch: Partial<Draft>) => void;
  accountName?: string;
  others: ImportAccount[];
  labels: string[];
  taken: string[];
  disabled: boolean;
}) {
  const failed = Object.keys(err).length > 0;
  const { blocked, reason, level, hit, candidates, fixed: cost, internal } = info;
  const { Icon, tone } = looks[level];
  const incoming = r.credit ?? (r.cents ?? 0) > 0;
  const move = r.choice === "move";
  const other = others.find((a) => a.id === r.other);
  const matches = hit ? [hit, ...candidates.filter((b) => b !== hit)] : candidates;
  const linkable = matches.filter((b) => !b.alias);
  const suggestion = linkable.find((b) => !taken.includes("link:" + b.id));
  const action = r.choice === "add" ? "Toevoegen"
    : move ? "Overschrijving"
      : r.choice ? "Koppelen" : hit?.alias ? "Al gekoppeld" : "Overslaan";

  const attr = (name: Field) => ({
    "aria-invalid": !!err[name],
    "aria-describedby": err[name] ? "bank-" + i + "-" + name : undefined,
  });
  const warning = (name: Field) => err[name] && (
    <span id={"bank-" + i + "-" + name} className="mt-1 block text-xs font-medium text-red-800 dark:text-red-300">
      {err[name]}
    </span>
  );

  return (
    <li data-bank-row={i} className={"min-w-0 rounded-2xl border bg-card shadow-sm " +
      (failed ? "border-red-500 ring-1 ring-red-500" : move ? "border-indigo-400" : "")}>
      <button type="button" disabled={disabled || !!blocked} aria-expanded={blocked ? undefined : open} onClick={onToggle}
        className="flex w-full min-w-0 items-center gap-3 rounded-2xl p-3 text-left enabled:hover:bg-accent/50">
        <span aria-hidden="true" className={"grid size-10 shrink-0 place-items-center rounded-xl " + tone}><Icon size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold">{r.description || "Zonder omschrijving"}</span>
          <span className="block break-words text-xs text-muted-foreground">
            {r.date ? displayDate(r.date) : "Geen datum"}
            {r.choice === "add" ? " · " + (r.category || "nog geen label") : ""}
            {move && other ? " · " + (incoming ? "van " : "naar ") + other.name : ""}
          </span>
          {reason !== "Nieuw" && <span className={"mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium " + tone}>{reason}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className={"block text-sm font-bold tabular-nums " + (incoming ? "text-emerald-700 dark:text-emerald-300" : "")}>
            {r.cents === null || r.status === "foreign" ? "?" : (incoming ? "+" : "") + money(r.cents)}
          </span>
          <span className="text-xs text-muted-foreground">{action}</span>
        </span>
        {!blocked && <ChevronDown aria-hidden="true" size={16} className={"shrink-0 text-muted-foreground " + (open ? "rotate-180" : "")} />}
      </button>

      {!blocked && level === "check" && !open && (
        <div className="space-y-2 px-3 pb-3 text-sm">
          {suggestion && (
            <p className="break-words rounded-xl bg-muted px-3 py-2 text-xs">
              In Geldtracker: {displayDate(suggestion.date)} · {suggestion.description} · {money(suggestion.cents)}
              {suggestion.receipt ? " · met bon" : ""}{suggestion.fixed ? " · vaste kost" : ""}
            </p>
          )}
          <div role="group" aria-label={"Keuze voor " + r.description} className="flex flex-wrap gap-2">
            {[
              ...(suggestion ? [["link:" + suggestion.id, "Dit is dezelfde"]] : []),
              ["add", suggestion ? "Apart toevoegen" : "Toevoegen"],
              ...(internal && others.length ? [["move", "Eigen overschrijving"]] : []),
              ["", "Overslaan"],
            ].map(([value, label]) => (
              <button key={label} type="button" disabled={disabled} aria-pressed={r.choice === value} onClick={() => change({ choice: value })}
                className="min-h-10 flex-auto rounded-xl border px-3 font-medium aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary">
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {open && !blocked && (
        <fieldset disabled={disabled} className={card + " rounded-t-none border-0 border-t bg-transparent pt-3 shadow-none sm:pt-4"}>
          <label className="block text-sm">
            Omschrijving
            <input className={field} {...attr("description")} value={r.description} maxLength={180}
              onChange={(e) => change({ description: e.target.value })} />
            {warning("description")}
          </label>
          {r.description !== r.original && (
            <p className="break-words text-xs text-muted-foreground">Gelezen als {r.original}</p>
          )}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="min-w-0">
              Datum
              <span className={"relative mt-1 flex h-11 items-center rounded-xl border bg-background px-3 tabular-nums focus-within:ring-2 focus-within:ring-primary " +
                (err.date ? "border-red-500" : "")}>
                <span aria-hidden="true">{displayDate(r.date)}</span>
                <input {...attr("date")} type="date" className="calendar-field-input" value={r.date || ""}
                  onChange={(e) => change({ date: e.target.value })} />
              </span>
              {warning("date")}
            </label>
            <label className="min-w-0">
              Bedrag (€)
              <input className={field} {...attr("amount")} inputMode="decimal"
                value={r.amountText ?? decimal(r.cents === null ? null : Math.abs(r.cents))}
                onChange={(e) => {
                  const n = parseAmountCents(e.target.value, { allowNegative: false });
                  change({ cents: n === null ? null : incoming ? n : -n, amountText: e.target.value, credit: incoming });
                }} />
              {warning("amount")}
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {["Uitgave", "Inkomst"].map((label, j) => (
              <button type="button" key={label} aria-pressed={incoming === !!j}
                className="min-h-11 rounded-xl border aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
                onClick={() => change({ cents: r.cents ? Math.abs(r.cents) * (j ? 1 : -1) : null, credit: !!j })}>
                {label}
              </button>
            ))}
          </div>
          {cost && !hit && (
            <p className="break-words text-sm">
              Lijkt op je vaste kost {cost.description} · {money(cost.amount_cents)}. Een losse boeking vervangt de planning niet.
            </p>
          )}
          {!!matches.length && (
            <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
              <p className="font-medium">Staat al in Geldtracker</p>
              {matches.map((b) => (
                <p key={b.id} className="break-words">
                  {displayDate(b.date)} · {b.description} · {money(b.cents)}
                  {b.receipt ? " · bon" : ""}{b.fixed ? " · vaste kost" : ""}{b.transfer ? " · intern" : ""}{b.alias ? " · gekoppeld" : ""}
                </p>
              ))}
            </div>
          )}
          <label className="block text-sm">
            Wat wil je doen?
            <select {...attr("choice")} className={field} value={r.choice} onChange={(e) => change({ choice: e.target.value })}>
              <option value="">Overslaan</option>
              {r.choice.startsWith("link:") && !linkable.some((b) => "link:" + b.id === r.choice) && (
                <option value={r.choice}>Koppeling controleren</option>
              )}
              {linkable.map((b) => (
                <option key={b.id} value={"link:" + b.id} disabled={taken.includes("link:" + b.id)}>
                  Koppelen · {displayDate(b.date)} · {b.description}
                </option>
              ))}
              <option value="add">{level === "new" ? "Toevoegen" : "Toch apart toevoegen"}</option>
              {!!others.length && <option value="move">Overschrijving tussen eigen rekeningen</option>}
            </select>
            {warning("choice")}
          </label>
          {move && (
            <>
              <label className="block text-sm">
                {incoming ? "Van rekening" : "Naar rekening"}
                <select className={field} {...attr("other")} value={r.other} onChange={(e) => change({ other: e.target.value })}>
                  <option value="">Kies rekening</option>
                  {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                {warning("other")}
              </label>
              {other && (
                <p className="break-words text-sm">
                  <ArrowRightLeft size={16} className="mr-2 inline" />
                  {incoming ? other.name : accountName} → {incoming ? accountName : other.name}
                </p>
              )}
            </>
          )}
          {r.choice === "add" && (
            <label className="block text-sm">
              Label
              <LabelChoice labels={labels} {...attr("category")} value={r.category} onChange={(category) => change({ category })} />
              {warning("category")}
            </label>
          )}
          {r.source > 0 && <p className="text-xs text-muted-foreground">Gelezen op beeld {r.source}</p>}
        </fieldset>
      )}
    </li>
  );
}
