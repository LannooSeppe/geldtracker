import { euro } from "@/lib/format";
import { Bulk } from "@/features/insights/bulk";
import { PageHeading } from "@/components/page-heading";
import { LabelBadge } from "@/features/labels/label-badge";
import { labelIcons, type SavedLabel } from "@/features/labels/label-style";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, ReceiptText, Trash2 } from "lucide-react";
import Link from "next/link";
import type { TransactionFilters } from "./transaction-history";
import { TransactionListMenu } from "./transaction-list-menu";
import { TransactionFilterBar } from "./transaction-filter-bar";
import type { TransactionHistoryOptions } from "./transaction-history-options";
import { transactionParams, withBack } from "./transaction-params";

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
  highestCents: number;
  summaryMonth?: string;
  summaryComparison?: string;
  currentMonth: string;
  categories: string[];
  savedLabels: SavedLabel[];
  receiptCategories: string[];
  status?: string;
};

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
  highestCents,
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

  const hasFilters = Object.values(filters).some(Boolean);
  const pageLinkClass = "min-h-11 rounded-xl border px-3 py-2 text-sm font-medium";

  const fixed = new URLSearchParams();
  if (summaryMonth) fixed.set("month", summaryMonth);
  if (summaryComparison) fixed.set("compare", summaryComparison);

  function pageHref(targetPage: number) {
    const params = transactionParams(filters, options);
    for (const [key, value] of fixed) params.set(key, value);
    if (targetPage > 1) params.set("page", String(targetPage));
    const query = params.toString();
    return query ? "/protected/transactions?" + query : "/protected/transactions";
  }

  // Editing a booking brings you back to this page with the same filters.
  const back = pageHref(page).split("?")[1];
  const backHref = summaryMonth ? "/protected/month?month=" + summaryMonth +
    (summaryComparison ? "&compare=" + summaryComparison : "") : "/protected";
  return (
    <section id="transacties" className="min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeading title="Transacties" backHref={backHref} backLabel="Terug" />
        <TransactionListMenu
          exportHref={!dateRangeError && !historyError && matchingCount !== 0
            ? "/api/transactions/export?" + transactionParams(filters, options).toString()
            : undefined}
        />
      </div>

      {labelsError && <p role="alert">Niet alle rekeningen of labels konden worden geladen.</p>}
      <TransactionFilterBar filters={filters} options={options} currentMonth={currentMonth} highest={highestCents} found={matchingCount}
        accounts={Array.from(accountNames, ([value, label]) => ({ value, label }))}
        categories={categories.map((value) => ({ value, label: optionLabel(value) }))}
        receiptCategories={receiptCategories.map((value) => ({ value, label: optionLabel(value) }))}
        fixedQuery={fixed.toString()} dateRangeError={dateRangeError} />

      {/* The fixed minimum height keeps the page still while the list gets shorter. */}
      <div className="min-h-[70vh] space-y-4">
      {status === "transaction-deleted-photo-remains" && (
        <p role="alert">Transactie verwijderd. De bonfoto kon niet worden verwijderd uit de opslag.</p>
      )}
      {status === "transaction-unavailable" && (
        <p role="alert">Deze transactie is niet beschikbaar om te bewerken.</p>
      )}

      {!dateRangeError && !historyError && matchingCount !== null && (
        <p role="status" className="text-sm text-muted-foreground">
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
              return <TransferRow key={transaction.transfer_id} transaction={transaction} transferId={transaction.transfer_id} back={back} />;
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
                      href={withBack("/protected/transactions/" + encodeURIComponent(transaction.id) + "/edit", back)}
                      data-edit=""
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
                  <Link href={withBack("/protected/transactions/" + encodeURIComponent(transaction.id) + "/receipt", back)} prefetch={false}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/20">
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
      </div>
    </section>
  );
}

function TransferRow({ transaction, transferId, back }: { transaction: RecentTransaction; transferId: string; back?: string }) {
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
      <Link href={withBack("/protected/transfers/" + encodeURIComponent(transferId) + "/delete", back)} prefetch={false}
        aria-label={"Overschrijving verwijderen " + transaction.accountLine} title="Overschrijving verwijderen"
        className="col-start-3 row-span-2 row-start-3 grid size-11 place-items-center justify-self-end rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground sm:row-start-2">
        <Trash2 aria-hidden size={16} />
      </Link>
    </li>
  );
}
