import Link from "next/link";
import { z } from "zod";
import type { TransactionFilters } from "./dashboard-data";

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
  receipt_items: unknown;
};

type RecentTransactionsProps = {
  recentTransactions: RecentTransaction[] | null;
  accountNames: Map<string, string>;
  historyError: boolean;
  filters: TransactionFilters;
  page: number;
  hasNextPage: boolean;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

const dateFormatter = new Intl.DateTimeFormat("nl-BE", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function RecentTransactions({
  recentTransactions,
  accountNames,
  historyError,
  filters,
  page,
  hasNextPage,
}: RecentTransactionsProps) {
  const hasFilters = Boolean(filters.accountId || filters.type);
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";
  const pageLinkClass = "rounded border px-3 py-2 text-sm font-medium";

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (filters.accountId) params.set("account", filters.accountId);
    if (filters.type) params.set("type", filters.type);
    if (targetPage > 1) params.set("page", String(targetPage));

    const query = params.toString();
    return query
      ? "/protected?" + query + "#recente-transacties"
      : "/protected#recente-transacties";
  }

  return (
    <section id="recente-transacties" className="space-y-3">
      <h2 className="text-xl font-semibold">Recente transacties</h2>

      <form
        action="/protected#recente-transacties"
        method="get"
        className="flex flex-wrap items-end gap-3"
      >
        <label className="min-w-32 flex-1 text-sm">
          Rekening
          <select name="account" defaultValue={filters.accountId ?? ""} className={fieldClass}>
            <option value="">Alle rekeningen</option>
            {Array.from(accountNames, ([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </label>
        <label className="min-w-32 flex-1 text-sm">
          Type
          <select name="type" defaultValue={filters.type ?? ""} className={fieldClass}>
            <option value="">Alle types</option>
            <option value="income">Inkomsten</option>
            <option value="expense">Uitgaven</option>
            <option value="transfer">Overschrijvingen</option>
          </select>
        </label>
        <button type="submit" className="rounded border px-3 py-2 text-sm font-medium">
          Filteren
        </button>
        {hasFilters && (
          <Link href="/protected#recente-transacties" className="py-2 text-sm underline">
            Wissen
          </Link>
        )}
      </form>

      {historyError ? (
        <p role="alert">Je transacties konden niet worden geladen.</p>
      ) : recentTransactions?.length ? (
        <ul className="divide-y rounded-lg border">
          {recentTransactions.map((transaction) => {
            const isExpense = transaction.type === "expense";
            const amount = (isExpense ? -1 : 1) * transaction.amount_cents;
            const receiptItems = Array.isArray(transaction.receipt_items)
              ? transaction.receipt_items.flatMap((item) => {
                  const parsed = receiptItemSchema.safeParse(item);
                  return parsed.success ? [parsed.data] : [];
                })
              : [];

            return (
              <li
                key={transaction.id}
                className="space-y-3 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">
                      {transaction.description}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {accountNames.get(transaction.account_id) ?? "Rekening"}
                      {" · "}
                      {transaction.category}
                    </p>
                    <time
                      dateTime={transaction.transaction_date}
                      className="text-sm text-muted-foreground"
                    >
                      {dateFormatter.format(new Date(transaction.transaction_date))}
                    </time>
                  </div>
                  <p className="shrink-0 font-semibold tabular-nums">
                    {isExpense ? "" : "+"}
                    {euro.format(amount / 100)}
                  </p>
                </div>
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
                              {item.category}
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
      {!historyError && (page > 1 || hasNextPage) && (
        <nav aria-label="Pagina’s met transacties" className="flex flex-wrap items-center gap-3">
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