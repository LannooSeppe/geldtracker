"use client";

import { ChevronDown, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { CalendarField } from "@/components/calendar-field";
import { lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import { parseAmountCents } from "@/lib/parse-amount-cents";
import { AmountSlider } from "./amount-slider";
import type { TransactionFilters } from "./transaction-history";
import {
  defaultTransactionHistoryOptions, transactionPageSizes, transactionSortOptions, type TransactionHistoryOptions,
} from "./transaction-history-options";
import { transactionParams } from "./transaction-params";

type Option = { value: string; label: string };
type Period = "all" | "current" | "previous" | "custom";
type Values = {
  q: string; account: string; type: string; category: string; receiptCategory: string;
  period: Period; from: string; to: string; min: string; max: string;
  sort: TransactionHistoryOptions["sort"]; size: TransactionHistoryOptions["pageSize"];
};
const types = [["income", "Inkomsten"], ["expense", "Uitgaven"], ["transfer", "Overschrijvingen"]] as const;
const fieldClass = "mt-1 block h-11 w-full min-w-0 max-w-full rounded-xl border bg-background px-2.5";
const euros = (cents?: number) => (cents ? (cents / 100).toFixed(2).replace(/\.00$/, "").replace(".", ",") : "");
const cents = (value: string) => (value.trim() ? parseAmountCents(value, { allowNegative: false }) : 0);
const shortDate = (date: string) => date.split("-").reverse().join("/");

function presets(month: string) {
  const previous = shiftMonth(month, -1);
  return {
    all: { from: "", to: "" },
    current: { from: month + "-01", to: lastDayOfMonth(month) },
    previous: { from: previous + "-01", to: lastDayOfMonth(previous) },
  };
}

function toValues(filters: TransactionFilters, options: TransactionHistoryOptions, month: string): Values {
  const from = filters.fromDate ?? "", to = filters.toDate ?? "";
  const dates = presets(month);
  const period = (["all", "current", "previous"] as const)
    .find((key) => dates[key].from === from && dates[key].to === to) ?? "custom";
  return {
    q: filters.description ?? "", account: filters.accountId ?? "", type: filters.type ?? "",
    category: filters.category ?? "", receiptCategory: filters.receiptCategory ?? "",
    period, from, to, min: euros(filters.minCents), max: euros(filters.maxCents),
    sort: options.sort, size: options.pageSize,
  };
}

function toQuery(values: Values) {
  return transactionParams({
    accountId: values.account, type: (values.type || undefined) as TransactionFilters["type"],
    fromDate: values.from, toDate: values.to, description: values.q.trim(),
    category: values.category, receiptCategory: values.receiptCategory,
    minCents: cents(values.min) ?? undefined, maxCents: cents(values.max) ?? undefined,
  }, { sort: values.sort, pageSize: values.size }).toString();
}

function badAmounts({ min, max }: Values) {
  const low = cents(min), high = cents(max);
  return low === null || high === null || Boolean(high && low > high);
}

export function TransactionFilterBar({ filters, options, currentMonth, accounts, categories, receiptCategories, highest, found, fixedQuery, dateRangeError }: {
  filters: TransactionFilters;
  options: TransactionHistoryOptions;
  currentMonth: string;
  accounts: Option[];
  categories: Option[];
  receiptCategories: Option[];
  highest: number;
  found: number | null;
  // Keeps the way back to the month page.
  fixedQuery: string;
  dateRangeError: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const timer = useRef<number>(undefined);
  const active = transactionParams(filters, options).toString();
  const [values, setValues] = useState(() => toValues(filters, options, currentMonth));
  const [shown, setShown] = useState(active);
  const [sent, setSent] = useState(active);
  // Follow the address after Back or another link, but never overwrite what you are typing.
  if (!pending && shown !== active) {
    setShown(active);
    if (sent !== active) {
      setSent(active);
      setValues(toValues(filters, options, currentMonth));
    }
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function show(next: Values) {
    window.clearTimeout(timer.current);
    if (badAmounts(next)) return;
    const query = toQuery(next);
    if (query === sent) return;
    setSent(query);
    const all = [query, fixedQuery].filter(Boolean).join("&");
    startTransition(() => router.replace("/protected/transactions" + (all ? "?" + all : ""), { scroll: false }));
  }
  function change(patch: Partial<Values>, delay = 0) {
    const next = { ...values, ...patch };
    setValues(next);
    window.clearTimeout(timer.current);
    if (delay) timer.current = window.setTimeout(() => show(next), delay);
    else show(next);
  }
  const dates = presets(currentMonth);
  const cleared = toValues({}, defaultTransactionHistoryOptions, currentMonth);
  const named = (list: Option[], value: string) => list.find((o) => o.value === value)?.label ?? value;
  const invalid = badAmounts(values);
  const chips: [string, Partial<Values>][] = [];
  if (values.account) chips.push([named(accounts, values.account), { account: "" }]);
  if (values.type) chips.push([types.find(([key]) => key === values.type)?.[1] ?? "", { type: "" }]);
  if (values.category) chips.push([named(categories, values.category), { category: "" }]);
  if (values.receiptCategory) chips.push(["Bon: " + named(receiptCategories, values.receiptCategory), { receiptCategory: "" }]);
  if (values.from || values.to) chips.push([
    values.period === "current" ? "Deze maand" : values.period === "previous" ? "Vorige maand"
      : [values.from && "vanaf " + shortDate(values.from), values.to && "tot en met " + shortDate(values.to)].filter(Boolean).join(" "),
    { period: "all", from: "", to: "" },
  ]);
  if (!invalid && (values.min || values.max)) chips.push([
    values.min && values.max ? "€ " + values.min + " tot € " + values.max : values.min ? "vanaf € " + values.min : "tot € " + values.max,
    { min: "", max: "" },
  ]);
  const canClear = chips.length > 0 || Boolean(values.q) || invalid
    || values.sort !== cleared.sort || values.size !== cleared.size;

  return (
    <form role="search" className="space-y-2.5" aria-busy={pending} onSubmit={(event: FormEvent) => {
      event.preventDefault();
      show(values);
    }}>
      <label className="relative block">
        <span className="sr-only">Zoek op omschrijving</span>
        {pending
          ? <LoaderCircle aria-hidden="true" className="absolute left-3 top-3.5 size-4 text-primary motion-safe:animate-spin" />
          : <Search aria-hidden="true" className="absolute left-3 top-3.5 size-4 text-muted-foreground" />}
        <input type="search" enterKeyHint="search" autoComplete="off" placeholder="Zoek op omschrijving" value={values.q}
          onChange={(e) => change({ q: e.target.value }, 300)}
          className="block h-11 w-full min-w-0 rounded-xl border bg-background pl-10 pr-3 text-base sm:text-sm" />
      </label>

      <details open={dateRangeError || undefined} className="group min-w-0 rounded-2xl border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Filters{chips.length > 0 ? " (" + chips.length + ")" : ""}</span>
          <span aria-hidden="true" className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">{found !== null && found.toLocaleString("nl-BE") + " gevonden"}</span>
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-end gap-3 rounded-b-2xl border-t bg-muted p-3">
          <div role="group" aria-label="Type" className="col-span-full grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-4">
            {[["", "Alles"], ...types].map(([value, label]) => (
              <button key={value} type="button" aria-pressed={values.type === value} onClick={() => change({ type: value })}
                className="min-h-11 min-w-0 rounded-xl border bg-background px-2 font-medium aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary">
                {label}
              </button>
            ))}
          </div>
          <AmountSlider highest={highest} min={values.min} max={values.max} invalid={invalid} onChange={(range) => change(range, 350)} />
          <Choice label="Rekening" all="Alle rekeningen" value={values.account} options={accounts} onChange={(account) => change({ account })} />
          <Choice label="Label" all="Alle labels" value={values.category} options={categories} onChange={(category) => change({ category })} />
          {(receiptCategories.length > 0 || values.receiptCategory) && (
            <Choice label="Bonlabel" all="Alle bonlabels" value={values.receiptCategory} options={receiptCategories} onChange={(receiptCategory) => change({ receiptCategory })} />
          )}
          <label className="min-w-0 text-sm">
            Periode
            <select value={values.period} className={fieldClass} onChange={(e) => {
              const period = e.target.value as Period;
              change(period === "custom" ? { period } : { period, ...dates[period] });
            }}>
              <option value="all">Alle periodes</option>
              <option value="current">Deze maand</option>
              <option value="previous">Vorige maand</option>
              <option value="custom">Aangepaste periode</option>
            </select>
          </label>
          {values.period === "custom" && (
            <div className="col-span-full grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3">
              <label className="min-w-0 text-sm">Vanaf
                <CalendarField type="date" name="from" value={values.from} onValueChange={(from) => change({ from }, 600)} />
              </label>
              <label className="min-w-0 text-sm">Tot en met
                <CalendarField type="date" name="to" value={values.to} onValueChange={(to) => change({ to }, 600)} />
              </label>
            </div>
          )}
          <label className="min-w-0 text-sm">
            Sorteren
            <select value={values.sort} className={fieldClass} onChange={(e) => change({ sort: e.target.value as Values["sort"] })}>
              {transactionSortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            Per pagina
            <select value={values.size} className={fieldClass} onChange={(e) => change({ size: Number(e.target.value) as Values["size"] })}>
              {transactionPageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
        </div>
      </details>

      {canClear && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map(([label, patch]) => (
            <button key={label} type="button" onClick={() => change(patch)} aria-label={"Filter verwijderen: " + label}
              className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-primary/40 bg-accent px-3 text-sm font-medium">
              <span className="min-w-0 truncate">{label}</span> <X aria-hidden="true" size={14} className="shrink-0" />
            </button>
          ))}
          <button type="button" onClick={() => change(cleared)} className="min-h-9 px-2 text-sm underline">Alles wissen</button>
        </div>
      )}
    </form>
  );
}

function Choice({ label, all, value, options, onChange }: {
  label: string; all: string; value: string; options: Option[]; onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 text-sm">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
        <option value="">{all}</option>
        {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
