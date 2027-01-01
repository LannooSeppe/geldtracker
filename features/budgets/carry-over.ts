// Plain rules without other imports, shared by the app and the notification sender.
export type TargetRow = { month: string; category: string; amount_cents: number; savings_paused: boolean };

// A removed budget is stored as the highest possible amount, which means no limit from that month on.
// Earlier months keep the budget they had.
export const noLimitCents = 99_999_999_999_999;

// A budget stays active every next month until it is changed or removed. Only a pause belongs to one month.
export function activeTargets(rows: TargetRow[], month: string) {
  const latest = new Map<string, TargetRow>();
  for (const row of rows) {
    if (row.month.slice(0, 7) > month) continue;
    const known = latest.get(row.category);
    if (!known || known.month < row.month) latest.set(row.category, row);
  }
  const goal = latest.get("");
  latest.delete("");
  const budgets = new Map([...latest.values()]
    .filter((row) => row.amount_cents !== noLimitCents)
    .sort((a, b) => a.category.localeCompare(b.category, "nl-BE"))
    .map((row) => [row.category, row.amount_cents] as const));
  return {
    budgets,
    goalCents: goal?.amount_cents ?? null,
    paused: Boolean(goal?.savings_paused && goal.month.slice(0, 7) === month),
  };
}
