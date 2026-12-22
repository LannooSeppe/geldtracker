import { accountCaption } from "./account-caption";
import Link from "next/link";
import { ArrowUpRight, CreditCard, PiggyBank } from "lucide-react";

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
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] sm:gap-3">
      {accounts.map((account, index) => {
        const balanceCents =
          account.opening_balance_cents + (changes.get(account.id) ?? 0);

        const isChecking = account.type === "checking";
        const Icon = isChecking ? CreditCard : PiggyBank;
        return (
          <li
            key={account.id}
            className="dashboard-reveal min-w-0"
            style={{ animationDelay: `${85 + Math.min(index, 5) * 55}ms` }}
          >
            <Link href={"/protected?account=" + encodeURIComponent(account.id) + "#recente-transacties"}
              prefetch={false} className="relative flex h-full flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card py-2.5 pl-3 pr-8 shadow-sm sm:block transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring sm:p-4">
              <span className="sr-only">Transacties van </span>
              <ArrowUpRight aria-hidden="true" size={16} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground sm:right-3 sm:top-3 sm:translate-y-0" />
              <div className="flex min-w-[7rem] flex-1 items-center gap-2 sm:items-start sm:gap-2.5 sm:pr-4">
                <span className="grid h-8 w-8 shrink-0 sm:h-9 sm:w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{accountCaption(account, accounts)}</p>
                  <p className="text-xs text-muted-foreground">{isChecking ? "Zichtrekening" : "Spaarboek"}</p>
                </div>
              </div>
              {balanceError ? (
                <p className="text-xs text-muted-foreground sm:mt-3">Actueel saldo kon niet worden geladen.</p>
              ) : (
                <p className="max-w-full break-words text-base font-bold tabular-nums tracking-tight sm:mt-3 sm:text-2xl">
                  <span className="sr-only">Actueel saldo </span>
                  {euro.format(balanceCents / 100)}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
