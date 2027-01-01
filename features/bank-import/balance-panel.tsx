"use client";

import { ArrowRight, Scale } from "lucide-react";
import { AccountIcon } from "@/features/accounts/account-icon";
import { card, decimal, field, money, type ImportAccount } from "./draft";
import type { FoundAccount } from "./match";

export type ExtraBalance = { found: FoundAccount; account: string; on: boolean };
const toggle = "flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium";

export function BalancePanel({ account, accounts, current, added, later, bank, setBank, target, auto, setAuto, options, extras, setExtras, clash, waiting, disabled }: {
  account: ImportAccount;
  accounts: ImportAccount[];
  current: number;
  added: number;
  later: number;
  bank: string;
  setBank: (value: string) => void;
  target: number | null;
  auto: boolean;
  setAuto: (value: boolean) => void;
  options: number[];
  extras: ExtraBalance[];
  setExtras: (value: ExtraBalance[]) => void;
  clash: boolean;
  waiting: boolean;
  disabled: boolean;
}) {
  const projected = current + added;
  const final = target === null ? null : target + later;
  const gap = final === null ? 0 : final - projected;
  const replace = (i: number, patch: Partial<ExtraBalance>) =>
    setExtras(extras.map((e, j) => (i === j ? { ...e, ...patch } : e)));

  return (
    <fieldset disabled={disabled} className={card}>
      <h2 className="flex items-center gap-2 text-lg font-bold"><Scale aria-hidden="true" size={19} className="text-primary" /> Saldo</h2>
      <div className="space-y-3 rounded-2xl bg-muted/60 p-3">
        <div className="flex items-center gap-3">
          <AccountIcon account={account} />
          <p className="min-w-0 flex-1 break-words font-semibold">{account.name}</p>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-xl font-bold tabular-nums">
          <span className="text-muted-foreground">{money(current)}</span>
          <ArrowRight aria-label="wordt" size={18} className="text-primary" />
          <span>{money(auto && final !== null ? final : projected)}</span>
        </p>
        <label className="block text-sm">
          Saldo volgens je bank (€)
          <input className={field} inputMode="decimal" placeholder="Niet gelezen, vul het zelf in" value={bank}
            aria-invalid={!!bank && target === null} onChange={(e) => setBank(e.target.value)} />
        </label>
        {bank && target === null && <p role="alert" className="text-sm">Vul een geldig bedrag in, bijvoorbeeld 1234,56.</p>}
        {options.length > 1 && (
          <div className="space-y-2 text-sm">
            <p>Je screenshots tonen verschillende saldo&apos;s. Kies het nieuwste.</p>
            <div className="flex flex-wrap gap-2">
              {options.map((b) => (
                <button type="button" key={b} aria-pressed={target === b} onClick={() => setBank(decimal(b))}
                  className="min-h-10 rounded-xl border bg-card px-3 tabular-nums aria-pressed:border-primary aria-pressed:text-primary">
                  {money(b)}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className={toggle + " bg-card"}>
          <input type="checkbox" className="size-5 accent-primary" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          Saldo automatisch gelijkzetten met de bank
        </label>
        {final !== null && (gap === 0 ? (
          <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Alles klopt. Je saldo komt overeen met de bank.</p>
        ) : (
          <p role="status" className="text-sm">
            Er is {money(Math.abs(gap))} {gap > 0 ? "meer" : "minder"} op je bank dan je boekingen verklaren.{" "}
            {auto
              ? "Dit verschil wordt in je beginsaldo verwerkt, er komt geen transactie bij. Controleer eerst of je geen betaling overslaat."
              : "Je saldo wordt niet aangepast."}
          </p>
        ))}
        {later !== 0 && <p className="text-xs text-muted-foreground">Boekingen met een latere datum ({money(later)}) blijven bovenop het banksaldo staan.</p>}
      </div>

      {extras.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold">Ook gevonden op je screenshots</h3>
          {extras.map((extra, i) => (
            <div key={i} className="space-y-2 rounded-2xl border p-3 text-sm">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="min-w-0 break-words font-medium">{extra.found.name}</span>
                <strong className="tabular-nums">{money(extra.found.cents)}</strong>
              </p>
              <label className="block">
                Hoort bij
                <select className={field} value={extra.account}
                  onChange={(e) => replace(i, { account: e.target.value, on: !!e.target.value })}>
                  <option value="">Niet aanpassen</option>
                  {accounts.filter((a) => a.id !== account.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              {extra.account && (
                <label className={toggle}>
                  <input type="checkbox" className="size-5 accent-primary" checked={extra.on} onChange={(e) => replace(i, { on: e.target.checked })} />
                  Saldo van deze rekening ook aanpassen
                </label>
              )}
            </div>
          ))}
          {clash && <p role="alert" className="text-sm">Je koos twee keer dezelfde rekening. Pas één keuze aan.</p>}
        </div>
      )}
      {waiting && <p className="text-sm">De saldo&apos;s worden pas aangepast nadat ook de regels met fouten verwerkt zijn.</p>}
    </fieldset>
  );
}
