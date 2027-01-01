import { Bulk } from "@/features/insights/bulk";
import Form from "next/form";
import { PageHeading } from "@/components/page-heading";
import { LabelBadge } from "@/features/labels/label-badge";
import { labelIcons, type SavedLabel } from "@/features/labels/label-style";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronDown, Pencil, ReceiptText, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import type { TransactionFilters } from "./transaction-history";
import { TransactionListMenu } from "./transaction-list-menu";
import { TransactionPeriodFilter } from "./transaction-period-filter";
import {
  defaultTransactionHistoryOptions,
  transactionPageSizes,
  transactionSortOptions,
  type TransactionHistoryOptions,
} from "./transaction-history-options";

type RecentTransaction = {
  id: string;
  accountLine: string;
  type: string;
  amount_cents: number;
  description: string;
  category: string;
  transaction_date: string;
  transfer_id: string | null;
  receipt_items: unknown;
  receipt_scanned: boolean | null;
  hasReceiptPhoto: boolean;
};

type RecentTransactionsProps = {
  recentTransactions: RecentTransaction[] | null;
  accountNames: Map<string, string>;
  historyError: boolean;
  labelsError: boolean;
  filters: TransactionFilters;
  dateRangeError: boolean;
  page: number;
  hasNextPage: boolean;
  options: TransactionHistoryOptions;
  matchingCount: number | null;
  summaryMonth?: string;
  summaryComparison?: string;
  currentMonth: string;
  categories: string[];
  savedLabels: SavedLabel[];
  receiptCategories: string[];
  status?: string;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

const numberFormatter = new Intl.NumberFormat("nl-BE");

const dateFormatter = new Intl.DateTimeFormat("nl-BE", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function RecentTransactions({
  recentTransactions,
  accountNames,
  historyError,
  labelsError,
  filters,
  dateRangeError,
  page,
  hasNextPage,
  options,
  matchingCount,
  summaryMonth,
  summaryComparison,
  currentMonth,
  categories,
  savedLabels,
  receiptCategories,
  status,
}: RecentTransactionsProps) {
  const styles = new Map(savedLabels.map((label) => [label.name, label]));
  function optionLabel(name: string) {
    const style = styles.get(name);
    return style ? labelIcons[style.icon].glyph + " " + name : name;
  }

  const filterCount = [
    filters.accountId, filters.type, filters.category, filters.receiptCategory, filters.fromDate || filters.toDate,
  ].filter(Boolean).length;
  const hasFilters = Boolean(filterCount || filters.description);
  const showReset = hasFilters || options.sort !== defaultTransactionHistoryOptions.sort
    || options.pageSize !== defaultTransactionHistoryOptions.pageSize;
  const fieldClass = "mt-1 block h-11 w-full min-w-0 max-w-full rounded-lg border bg-background px-2.5";
  const pageLinkClass = "rounded border px-3 py-2 text-sm font-medium";

  function filterParams() {
    const params = new URLSearchParams();
    if (filters.accountId) params.set("account", filters.accountId);
    if (filters.type) params.set("type", filters.type);
    if (filters.fromDate) params.set("from", filters.fromDate);
    if (filters.toDate) params.set("to", filters.toDate);
    if (filters.description) params.set("q", filters.description);
    if (filters.category) params.set("category", filters.category);
    if (filters.receiptCategory) {
      params.set("receiptCategory", filters.receiptCategory);
    }
    if (options.sort !== defaultTransactionHistoryOptions.sort) {
      params.set("sort", options.sort);
    }
    return params;
  }

  function pageHref(targetPage: number, reset = false) {
    const params = reset ? new URLSearchParams() : filterParams();
    if (summaryMonth) params.set("month", summaryMonth);
    if (summaryComparison) params.set("compare", summaryComparison);
    if (!reset && options.pageSize !== defaultTransactionHistoryOptions.pageSize) {
      params.set("size", String(options.pageSize));
    }
    if (targetPage > 1) params.set("page", String(targetPage));

    const query = params.toString();
    return query ? "/protected/transactions?" + query : "/protected/transactions";
  }

  const backHref = summaryMonth ? "/protected/month?month=" + summaryMonth +
    (summaryComparison ? "&compare=" + summaryComparison : "") : "/protected";
  return (
    <section id="transacties" className="min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeading title="Transacties" backHref={backHref} backLabel="Terug" />
        <TransactionListMenu
          exportHref={!dateRangeError && !historyError && matchingCount !== 0
            ? "/api/transactions/export?" + filterParams().toString()
            : undefined}
        />
      </div>

      {labelsError && <p role="alert">Niet alle rekeningen of labels konden worden geladen.</p>}
      <Form key={pageHref(1)} action="/protected/transactions" prefetch={false} className="space-y-2.5">
        {summaryMonth && <input type="hidden" name="month" value={summaryMonth} />}
        {summaryComparison && <input type="hidden" name="compare" value={summaryComparison} />}
        <div className="flex items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Zoek op omschrijving</span>
            <input
              type="search"
              name="q"
              placeholder="Zoek op omschrijving"
              defaultValue={filters.description ?? ""}
              className="block h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base sm:text-sm"
            />
          </label>
          <button type="submit" aria-label="Zoeken" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border hover:bg-accent">
            <Search aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <details open={dateRangeError} className="animated-disclosure group min-w-0 rounded-2xl border">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>Filters{filterCount > 0 ? " (" + filterCount + ")" : ""}</span>
            <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-end gap-3 border-t bg-muted p-3">
            <label className="min-w-0 text-sm">
              Rekening
              <select name="account" defaultValue={filters.accountId ?? ""} className={fieldClass}>
                <option value="">Alle rekeningen</option>
                {Array.from(accountNames, ([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm">
              Type
              <select name="type" defaultValue={filters.type ?? ""} className={fieldClass}>
                <option value="">Alle types</option>
                <option value="income">Inkomsten</option>
                <option value="expense">Uitgaven</option>
                <option value="transfer">Overschrijvingen</option>
              </select>
            </label>
            <label className="min-w-0 text-sm">
              Label
              <select name="category" defaultValue={filters.category ?? ""} className={fieldClass}>
                <option value="">Alle labels</option>
                {filters.category && !categories.includes(filters.category) && (
                  <option value={filters.category}>{filters.category}</option>
                )}
                {categories.map((category) => (
                  <option key={category} value={category}>{optionLabel(category)}</option>
                ))}
              </select>
            </label>
            {(receiptCategories.length > 0 || filters.receiptCategory) && (
              <label className="min-w-0 text-sm">
                Bonlabel
                <select
                  name="receiptCategory"
                  defaultValue={filters.receiptCategory ?? ""}
                  className={fieldClass}
                >
                  <option value="">Alle bonlabels</option>
                  {filters.receiptCategory && !receiptCategories.includes(filters.receiptCategory) && (
                    <option value={filters.receiptCategory}>{filters.receiptCategory}</option>
                  )}
                  {receiptCategories.map((category) => (
                    <option key={category} value={category}>{optionLabel(category)}</option>
                  ))}
                </select>
              </label>
            )}
            <TransactionPeriodFilter
              key={currentMonth + ":" + (filters.fromDate ?? "") + ":" + (filters.toDate ?? "")}
              currentMonth={currentMonth}
              from={filters.fromDate}
              to={filters.toDate}
              fieldClass={fieldClass}
            />
            <label className="min-w-0 text-sm">
              Sorteren
              <select name="sort" defaultValue={options.sort} className={fieldClass}>
                {transactionSortOptions.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm">
              Per pagina
              <select name="size" defaultValue={options.pageSize} className={fieldClass}>
                {transactionPageSizes.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="col-span-full min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              Toepassen
            </button>
          </div>
        </details>

        {showReset && (
          <Link href={pageHref(1, true)} prefetch={false} className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm underline">
            Wissen
          </Link>
        )}
      </Form>

      {status === "transaction-deleted-photo-remains" && (
        <p role="alert">Transactie verwijderd. De bonfoto kon niet worden verwijderd uit de opslag.</p>
      )}
      {status === "transaction-unavailable" && (
        <p role="alert">Deze transactie is niet beschikbaar om te bewerken.</p>
      )}

      {!dateRangeError && !historyError && matchingCount !== null && (
        <p className="text-sm text-muted-foreground">
          {numberFormatter.format(matchingCount)}{" "}
          {matchingCount === 1 ? "transactie" : "transacties"}
          {filters.accountId && <span className="break-words"> · {accountNames.get(filters.accountId)}</span>}
        </p>
      )}

      {!!recentTransactions?.length && <Bulk key={recentTransactions.map(t=>t.id).join()} items={recentTransactions.map(({id,description,type,amount_cents,transaction_date,transfer_id})=>({id,description,type,amount_cents,transaction_date,transfer_id}))} labels={Array.from(new Set([...styles.keys(),...categories]))}/>}
      {dateRangeError ? (
        <p role="alert">Kies een einddatum op of na de begindatum.</p>
      ) : historyError ? (
        <p role="alert">Je transacties konden niet worden geladen.</p>
      ) : recentTransactions?.length ? (
        <ul className="divide-y rounded-2xl border">
          {recentTransactions.map((transaction) => {
            if (transaction.transfer_id !== null) {
              return <TransferRow key={transaction.transfer_id} transaction={transaction} transferId={transaction.transfer_id} />;
            }
            const isExpense = transaction.type === "expense";
            const label = styles.get(transaction.category);
            const amount = (isExpense ? -1 : 1) * transaction.amount_cents;
            const receiptCount = Array.isArray(transaction.receipt_items) ? transaction.receipt_items.length : 0;
            const hasReceiptDetails = (receiptCount > 0 || transaction.hasReceiptPhoto);
            const receiptBadge = transaction.receipt_scanned === true
              ? "Gescande bon"
              : transaction.receipt_scanned === null && hasReceiptDetails
                ? "Bongegevens"
                : null;
            const Icon = receiptBadge ? ReceiptText : isExpense ? ArrowUpRight : ArrowDownLeft;
            const tone = receiptBadge
              ? "bg-primary/10 text-primary"
              : isExpense
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";

            return (
              <li
                key={transaction.id}
                data-swipe=""
                className={"space-y-3 p-3 first:rounded-t-2xl last:rounded-b-2xl sm:p-4" + (receiptBadge ? " bg-primary/5" : "")}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 min-[400px]:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-3">
                  <span className={"hidden h-8 w-8 place-items-center rounded-xl min-[400px]:grid " + tone}>
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-medium">
                      {transaction.description}
                    </p>
                    {receiptBadge && (
                      <p className="text-xs font-semibold text-primary">{receiptBadge}</p>
                    )}
                    <p className="break-words text-sm text-muted-foreground">
                      {transaction.accountLine}
                      {!label && transaction.category && <>{" · "}{transaction.category}</>}
                    </p>
                    {label && <p className="my-1"><LabelBadge label={label} /></p>}
                    <time
                      dateTime={transaction.transaction_date}
                      className="text-sm text-muted-foreground"
                    >
                      {dateFormatter.format(new Date(transaction.transaction_date))}
                    </time>
                  </div>
                  <div className="flex max-w-[8rem] min-w-0 flex-col items-end gap-1 text-right sm:max-w-[11rem]">
                    <p className="break-all font-semibold tabular-nums">
                      {isExpense ? "" : "+"}
                      {euro.format(amount / 100)}
                    </p>
                    <Link
                      href={"/protected/transactions/" + encodeURIComponent(transaction.id) + "/edit"}
                      prefetch={false}
                      aria-label={"Bewerken " + transaction.description}
                      title="Bewerken"
                      className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Pencil aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
                {hasReceiptDetails && (
                  <Link href={"/protected/transactions/" + encodeURIComponent(transaction.id) + "/receipt"} prefetch={false}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/20">
                    <ReceiptText aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {receiptCount ? `Bekijk bonartikelen (${receiptCount})` : "Bekijk bon"}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>
          {page > 1
            ? "Geen transacties op deze pagina."
            : hasFilters
              ? "Geen transacties gevonden voor deze filters."
              : "Je hebt nog geen transacties geboekt."}
        </p>
      )}
      {!dateRangeError && !historyError && (page > 1 || hasNextPage) && (
        <nav aria-label="Pagina's met transacties" className="flex flex-wrap items-center gap-3">
          {page > 1 && (
            <Link href={pageHref(page - 1)} prefetch={false} className={pageLinkClass}>
              Vorige
            </Link>
          )}
          <span className="text-sm text-muted-foreground">Pagina {page}</span>
          {hasNextPage && (
            <Link href={pageHref(page + 1)} prefetch={false} className={pageLinkClass}>
              Volgende
            </Link>
          )}
          {page > 2 && !recentTransactions?.length && (
            <Link href={pageHref(1)} prefetch={false} className={pageLinkClass}>
              Naar pagina 1
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}

function TransferRow({ transaction, transferId }: { transaction: RecentTransaction; transferId: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 bg-indigo-50 p-3 first:rounded-t-2xl last:rounded-b-2xl dark:bg-indigo-950/60 sm:gap-x-3 sm:p-4">
      <span className="grid size-8 place-items-center rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 sm:row-span-3 sm:self-start">
        <ArrowLeftRight aria-hidden size={16} />
      </span>
      <p className="col-span-2 break-words font-medium sm:col-span-1">{transaction.description}</p>
      <p className="col-span-3 break-words text-sm font-medium text-indigo-800 dark:text-indigo-200 sm:col-span-1 sm:col-start-2 sm:row-start-2">
        {transaction.accountLine}
      </p>
      <time dateTime={transaction.transaction_date}
        className="col-span-2 break-words text-sm text-muted-foreground sm:col-span-1 sm:col-start-2 sm:row-start-3">
        {dateFormatter.format(new Date(transaction.transaction_date))}
      </time>
      <p className="col-span-2 col-start-1 row-start-4 break-words font-semibold tabular-nums sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:max-w-44 sm:text-right">
        {euro.format(transaction.amount_cents / 100)}
      </p>
      <Link href={"/protected/transfers/" + encodeURIComponent(transferId) + "/delete"} prefetch={false}
        aria-label={"Overschrijving verwijderen " + transaction.accountLine} title="Overschrijving verwijderen"
        className="col-start-3 row-span-2 row-start-3 grid size-11 place-items-center justify-self-end rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground sm:row-start-2">
        <Trash2 aria-hidden size={16} />
      </Link>
    </li>
  );
}
