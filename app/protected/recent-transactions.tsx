import { LabelBadge } from "./label-badge";
import { labelIcons, type SavedLabel } from "./label-style";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download, List, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import type { TransactionFilters } from "./transaction-history";
import {
  defaultTransactionHistoryOptions,
  transactionPageSizes,
  transactionSortOptions,
  type TransactionHistoryOptions,
} from "./transaction-history-options";

const receiptItemSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().trim().min(1),
  lineTotalCents: z.number().int().nullable(),
});

type RecentTransaction = {
  id: string;
  account_id: string;
  type: string;
  amount_cents: number;
  description: string;
  category: string;
  transaction_date: string;
  transfer_id: string | null;
  receipt_items: unknown;
  hasReceiptPhoto: boolean;
};

type RecentTransactionsProps = {
  recentTransactions: RecentTransaction[] | null;
  accountNames: Map<string, string>;
  historyError: boolean;
  filters: TransactionFilters;
  dateRangeError: boolean;
  page: number;
  hasNextPage: boolean;
  options: TransactionHistoryOptions;
  matchingCount: number | null;
  summaryMonth?: string;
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
  filters,
  dateRangeError,
  page,
  hasNextPage,
  options,
  matchingCount,
  summaryMonth,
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

  const hasFilters = Boolean(
    filters.accountId ||
    filters.type ||
    filters.fromDate ||
    filters.toDate ||
    filters.description ||
    filters.category ||
    filters.receiptCategory,
  );
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";
  const pageLinkClass = "rounded border px-3 py-2 text-sm font-medium";

  function filterParams(activeFilters = filters) {
    const params = new URLSearchParams();
    if (activeFilters.accountId) params.set("account", activeFilters.accountId);
    if (activeFilters.type) params.set("type", activeFilters.type);
    if (activeFilters.fromDate) params.set("from", activeFilters.fromDate);
    if (activeFilters.toDate) params.set("to", activeFilters.toDate);
    if (activeFilters.description) params.set("q", activeFilters.description);
    if (activeFilters.category) params.set("category", activeFilters.category);
    if (activeFilters.receiptCategory) {
      params.set("receiptCategory", activeFilters.receiptCategory);
    }
    if (options.sort !== defaultTransactionHistoryOptions.sort) {
      params.set("sort", options.sort);
    }
    return params;
  }

  function pageHref(targetPage: number, activeFilters = filters) {
    const params = filterParams(activeFilters);
    if (summaryMonth) params.set("month", summaryMonth);
    if (options.pageSize !== defaultTransactionHistoryOptions.pageSize) {
      params.set("size", String(options.pageSize));
    }
    if (targetPage > 1) params.set("page", String(targetPage));

    const query = params.toString();
    return query
      ? "/protected?" + query + "#recente-transacties"
      : "/protected#recente-transacties";
  }

  return (
    <section id="recente-transacties" className="min-w-0 scroll-mt-4 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
          <List aria-hidden="true" className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
          Recente transacties
        </h2>
        {!dateRangeError && !historyError && matchingCount !== 0 && (
          <a
            href={"/api/transactions/export?" + filterParams().toString()}
            download
            className={pageLinkClass + " inline-flex items-center gap-2"}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            CSV downloaden
          </a>
        )}
      </div>

      <form
        action="/protected#recente-transacties"
        method="get"
        className="grid min-w-0 grid-cols-1 items-end gap-3 rounded-2xl border bg-muted p-3 min-[390px]:grid-cols-2 xl:grid-cols-3"
      >
        {summaryMonth && <input type="hidden" name="month" value={summaryMonth} />}
        <label className="col-span-full min-w-0 text-sm">
          Zoek op omschrijving
          <input
            type="search"
            name="q"
            defaultValue={filters.description ?? ""}
            className={fieldClass}
          />
        </label>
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
          Categorie
          <select name="category" defaultValue={filters.category ?? ""} className={fieldClass}>
            <option value="">Alle categorieën</option>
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
        <label className="min-w-0 text-sm">
          Vanaf
          <input
            type="date"
            name="from"
            defaultValue={filters.fromDate ?? ""}
            className={fieldClass}
          />
        </label>
        <label className="min-w-0 text-sm">
          Tot en met
          <input
            type="date"
            name="to"
            defaultValue={filters.toDate ?? ""}
            className={fieldClass}
          />
        </label>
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
        <button type="submit" className="rounded-xl bg-rose-700 px-3 py-2 text-sm font-medium text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200">
          Filteren
        </button>
        {hasFilters && (
          <Link href={pageHref(1, {})} className="py-2 text-sm underline">
            Wissen
          </Link>
        )}
      </form>

      <Link href="/protected/categories" prefetch={false} className="inline-block text-sm underline">
        Labels beheren
      </Link>

      {status === "transaction-deleted" && <p role="status">Transactie verwijderd.</p>}
      {status === "transaction-deleted-photo-remains" && (
        <p role="alert">Transactie verwijderd. De bonfoto kon niet worden verwijderd uit de opslag.</p>
      )}
      {status === "transaction-updated" && (
        <p role="status">Wijzigingen opgeslagen.</p>
      )}
      {status === "transaction-unavailable" && (
        <p role="alert">Deze transactie is niet beschikbaar om te bewerken.</p>
      )}

      {!dateRangeError && !historyError && matchingCount !== null && (
        <p className="text-sm text-muted-foreground">
          {numberFormatter.format(matchingCount)}{" "}
          {matchingCount === 1 ? "transactie" : "transacties"}
        </p>
      )}

      {dateRangeError ? (
        <p role="alert">Kies een einddatum op of na de begindatum.</p>
      ) : historyError ? (
        <p role="alert">Je transacties konden niet worden geladen.</p>
      ) : recentTransactions?.length ? (
        <ul className="divide-y rounded-2xl border">
          {recentTransactions.map((transaction) => {
            const isExpense = transaction.type === "expense";
            const label = styles.get(transaction.category);
            const amount = (isExpense ? -1 : 1) * transaction.amount_cents;
            const isTransfer = transaction.transfer_id !== null;
            const Icon = isTransfer ? ArrowLeftRight : isExpense ? ArrowUpRight : ArrowDownLeft;
            const tone = isTransfer
              ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
              : isExpense
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";
            const receiptItems = Array.isArray(transaction.receipt_items)
              ? transaction.receipt_items.flatMap((item) => {
                  const parsed = receiptItemSchema.safeParse(item);
                  return parsed.success ? [parsed.data] : [];
                })
              : [];

            return (
              <li
                key={transaction.id}
                className="space-y-3 p-3 sm:p-4"
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 sm:gap-3">
                  <span className={"grid h-8 w-8 place-items-center rounded-xl " + tone}>
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-medium">
                      {transaction.description}
                    </p>
                    <p className="break-words text-sm text-muted-foreground">
                      {accountNames.get(transaction.account_id) ?? "Rekening"}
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
                    {transaction.transfer_id === null ? (
                      <Link
                        href={"/protected/transactions/" + encodeURIComponent(transaction.id) + "/edit"}
                        prefetch={false}
                        aria-label={"Bewerken " + transaction.description}
                        title="Bewerken"
                        className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                      </Link>
                    ) : (
                      <Link
                        href={"/protected/transfers/" + encodeURIComponent(transaction.transfer_id) + "/delete"}
                        prefetch={false}
                        aria-label={"Overschrijving verwijderen " + transaction.description}
                        title="Overschrijving verwijderen"
                        className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
                {transaction.hasReceiptPhoto && (
                  <a
                    href={"/api/transactions/" + encodeURIComponent(transaction.id) + "/receipt"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-sm underline"
                  >
                    Bekijk bonfoto
                  </a>
                )}
                {receiptItems.length > 0 && (
                  <details className="space-y-2 border-t pt-2">
                    <summary className="w-fit cursor-pointer text-sm font-medium">
                      Bonartikelen ({receiptItems.length})
                    </summary>
                    <ul className="divide-y">
                      {receiptItems.map((item, index) => (
                        <li
                          key={index}
                          className="flex items-start justify-between gap-3 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="break-words">{item.name}</p>
                            <p className="break-words text-muted-foreground">
                              {styles.has(item.category) ? <LabelBadge label={styles.get(item.category)!} /> : item.category}
                            </p>
                          </div>
                          <span className="shrink-0 tabular-nums">
                            {item.lineTotalCents === null
                              ? "Geen bedrag"
                              : euro.format(item.lineTotalCents / 100)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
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
