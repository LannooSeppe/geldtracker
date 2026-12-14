import { CreditCard, PiggyBank } from "lucide-react";

type Account = {
  id: string;
  name: string;
  type: string;
  opening_balance_cents: number;
};

type AccountListProps = {
  accounts: Account[] | null;
  changes: Map<string, number>;
  hasError: boolean;
  balanceError: boolean;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

export function AccountList({
  accounts,
  changes,
  hasError,
  balanceError,
}: AccountListProps) {
  if (hasError) {
    return <p role="alert">Je rekeningen konden niet worden geladen.</p>;
  }

  if (!accounts?.length) {
    return <p>Je hebt nog geen rekeningen toegevoegd.</p>;
  }

  return (
    <ul className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
      {accounts.map((account, index) => {
        const balanceCents =
          account.opening_balance_cents + (changes.get(account.id) ?? 0);

        const isChecking = account.type === "checking";
        const Icon = isChecking ? CreditCard : PiggyBank;
        return (
          <li
            key={account.id}
            className="dashboard-reveal min-w-0 rounded-2xl border bg-card p-3 shadow-sm sm:p-4"
            style={{ animationDelay: `${85 + Math.min(index, 5) * 55}ms` }}
          >
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-2.5">
              <span className={isChecking
                ? "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200"}
              >
                <Icon aria-hidden="true" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{account.name}</p>
                <p className="text-xs text-muted-foreground">{isChecking ? "Zichtrekening" : "Spaarboek"}</p>
              </div>
            </div>
            {balanceError ? (
              <p className="mt-3 text-xs text-muted-foreground">Actueel saldo kon niet worden geladen.</p>
            ) : (
              <p className="mt-3 break-words text-lg font-bold tabular-nums tracking-tight sm:text-2xl">
                <span className="sr-only">Actueel saldo </span>
                {euro.format(balanceCents / 100)}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
