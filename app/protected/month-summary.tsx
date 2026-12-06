type MonthSummaryProps = {
  income: number;
  expenses: number;
  savings: number;
  savingsGoal: number;
  hasSavingsAccount: boolean;
  hasError: boolean;
};

const euro = new Intl.NumberFormat("nl-BE", {
  style: "currency",
  currency: "EUR",
});

export function MonthSummary({
  income,
  expenses,
  savings,
  savingsGoal,
  hasSavingsAccount,
  hasError,
}: MonthSummaryProps) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h2 className="text-xl font-semibold">Deze maand</h2>

      {hasError ? (
        <p role="alert">Je maandtotalen konden niet worden geladen.</p>
      ) : (
        <dl className="space-y-2">
          <div className="flex justify-between gap-3">
            <dt>Inkomsten</dt>
            <dd>{euro.format(income / 100)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Uitgaven</dt>
            <dd>{euro.format(expenses / 100)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
            <dt>Inkomsten min uitgaven</dt>
            <dd>{euro.format((income - expenses) / 100)}</dd>
          </div>

          {hasSavingsAccount && (
            <div className="space-y-1 border-t pt-2">
              <dt>Spaardoel</dt>
              <dd className="font-semibold">
                {euro.format(savings / 100)} van {euro.format(savingsGoal / 100)}
              </dd>
              <dd className="text-sm text-muted-foreground">
                {savings >= savingsGoal
                  ? "Spaardoel bereikt"
                  : `Nog ${euro.format((savingsGoal - savings) / 100)} te sparen`}
              </dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}