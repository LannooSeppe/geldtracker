type RecentTransaction = {
  id: string;
  account_id: string;
  type: string;
  amount_cents: number;
  description: string;
  category: string;
  transaction_date: string;
};

type RecentTransactionsProps = {
  recentTransactions: RecentTransaction[] | null;
  accountNames: Map<string, string>;
  historyError: boolean;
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
}: RecentTransactionsProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Recente transacties</h2>

      {historyError ? (
        <p role="alert">Je transacties konden niet worden geladen.</p>
      ) : recentTransactions?.length ? (
        <ul className="divide-y rounded-lg border">
          {recentTransactions.map((transaction) => {
            const isExpense = transaction.type === "expense";
            const amount = (isExpense ? -1 : 1) * transaction.amount_cents;

            return (
              <li
                key={transaction.id}
                className="flex items-start justify-between gap-3 p-4"
              >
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
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Je hebt nog geen transacties geboekt.</p>
      )}
    </section>
  );
}