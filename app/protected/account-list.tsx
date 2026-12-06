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
    <ul className="space-y-3">
      {accounts.map((account) => {
        const balanceCents =
          account.opening_balance_cents + (changes.get(account.id) ?? 0);

        return (
          <li key={account.id} className="rounded-lg border p-4">
            <p className="font-semibold">{account.name}</p>
            <p>{account.type === "checking" ? "Zichtrekening" : "Spaarboek"}</p>
            <p>
              {balanceError
                ? "Actueel saldo kon niet worden geladen."
                : `Actueel saldo ${euro.format(balanceCents / 100)}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}