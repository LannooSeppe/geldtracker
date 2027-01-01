import { ChevronDown, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/components/meter";
import { LabelField } from "@/features/labels/label-field";
import type { SavedLabel } from "@/features/labels/label-style";
import { LabelTile } from "@/features/labels/label-tile";
import { euro } from "@/lib/format";
import { saveMonthlyTarget } from "./actions";
import { AmountField, primaryButton } from "./amount-field";
import { budgetStatus } from "./monthly-targets";

const colors = { under: "bg-primary", near: "bg-amber-500", reached: "bg-amber-500", over: "bg-red-500" };
const summary = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

// spent is null when the spending of this month could not be loaded.
export function LabelBudgets({ month, budgets, spent, labels, requested }: {
  month: string;
  budgets: Map<string, number>;
  spent: ((label: string) => number) | null;
  labels: SavedLabel[];
  requested: string;
}) {
  const rows = Array.from(budgets, ([name, budget]) => ({
    name, budget, used: spent?.(name) ?? 0,
    label: labels.find((label) => label.name === name) ?? { name, color: "slate" as const, icon: "tag" as const },
  }));
  const total = rows.reduce((sum, row) => sum + row.budget, 0);
  const used = rows.reduce((sum, row) => sum + row.used, 0);
  const fields = (
    <>
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="target" value="category" />
    </>
  );

  return (
    <section className="min-w-0 space-y-4 rounded-3xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Wallet aria-hidden size={20} /></span>
        <h2 className="text-lg font-bold">Budget per label</h2>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Je hebt nog geen budgetten. Kies hieronder een label en hoeveel je er per maand maximaal aan wilt uitgeven.
        </p>
      ) : (
        <>
          {spent && rows.length > 1 && (
            <div className="space-y-2 rounded-2xl bg-muted p-4 tabular-nums">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-sm text-muted-foreground">Samen uitgegeven</span>
                <span className="text-sm"><strong className="text-lg">{euro.format(used / 100)}</strong> van {euro.format(total / 100)}</span>
              </p>
              <Meter label="Alle budgetten samen" amount={used} limit={total} color={colors[budgetStatus(used, total)]} />
            </div>
          )}
          <p className="text-sm text-muted-foreground">Je budgetten gaan vanzelf mee naar de volgende maand. Het uitgegeven bedrag begint dan weer bij € 0.</p>
          <ul className="divide-y rounded-2xl border">
            {rows.map(({ name, budget, used, label }) => {
              const status = budgetStatus(used, budget);
              const left = euro.format(Math.abs(budget - used) / 100);
              return (
                <li key={name + budget}>
                  <details open={name === requested || undefined} className="group">
                    <summary className={summary + " flex items-center gap-3 rounded-2xl p-3 hover:bg-accent"}>
                      <LabelTile label={label} />
                      <span className="min-w-0 flex-1 space-y-1.5">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <span className="min-w-0 break-words font-semibold">{name}</span>
                          <span className="text-sm tabular-nums text-muted-foreground">
                            {spent && euro.format(used / 100) + " van "}{euro.format(budget / 100)}
                          </span>
                        </span>
                        {spent && (
                          <>
                            <Meter label={"Budget " + name} amount={used} limit={budget} color={colors[status]} />
                            <span className={"block text-xs " + (status === "over" ? "font-semibold text-destructive" : "text-muted-foreground")}>
                              {status === "over" ? left + " te veel uitgegeven"
                                : status === "reached" ? "Budget is op"
                                : status === "near" ? "Bijna op, nog " + left
                                : "Nog " + left}
                            </span>
                          </>
                        )}
                      </span>
                      <ChevronDown aria-hidden size={17} className="shrink-0 text-muted-foreground group-open:rotate-180" />
                      <span className="sr-only">Aanpassen</span>
                    </summary>
                    <form action={saveMonthlyTarget} className="space-y-3 p-3 pt-1">
                      {fields}
                      <input type="hidden" name="category" value={name} />
                      <AmountField label="Budget per maand" cents={budget} />
                      <div className="grid grid-cols-2 gap-2">
                        <button name="intent" value="save" className={primaryButton}>Opslaan</button>
                        <button name="intent" value="remove" formNoValidate aria-label={"Budget verwijderen: " + name}
                          className="min-h-11 rounded-xl border px-3 text-sm font-medium text-destructive hover:bg-accent">Verwijderen</button>
                      </div>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <details key={rows.length} open={!rows.length || Boolean(requested && !budgets.has(requested)) || undefined} className="group rounded-2xl border border-dashed">
        <summary className={summary + " flex min-h-12 items-center gap-2 rounded-2xl px-4 text-sm font-semibold text-primary hover:bg-accent"}>
          <Plus aria-hidden size={17} className="group-open:rotate-45" /> Budget toevoegen
        </summary>
        <form action={saveMonthlyTarget} className="space-y-3 p-4 pt-2">
          {fields}
          <LabelField name="category" labels={labels.filter((label) => !budgets.has(label.name))} defaultValue={budgets.has(requested) ? "" : requested} />
          <AmountField label="Hoeveel mag je per maand maximaal uitgeven?" />
          <button name="intent" value="save" className={primaryButton}>Budget opslaan</button>
          <Link href="/protected/categories" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline">Labels beheren</Link>
        </form>
      </details>
    </section>
  );
}
