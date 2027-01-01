import { activeTargets, type TargetRow } from "../../../features/budgets/carry-over.ts";
import { allocateExpenseCategories } from "../../../features/month/expense-breakdown.ts";
import { addDays, paymentDates, type Schedule } from "../../../features/recurring-expenses/schedule.ts";

export type Message = { key: string; kind: "budgets" | "payments"; title: string; body: string; url: string };
type Expense = { amount_cents: number; category: string | null; receipt_items: unknown };
type Fixed = Schedule & { id: string; description: string; amount_cents: number };
type Repayment = { id: string; recipient: string; amount_cents: number; due_on: string };

const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });

// What one person should hear today. The key makes sure every message is sent only once.
export function dailyMessages({ today, targets, expenses, fixed, repayments }: {
  today: string; targets: TargetRow[]; expenses: Expense[]; fixed: Fixed[]; repayments: Repayment[];
}): Message[] {
  const month = today.slice(0, 7);
  const spent = new Map<string | null, number>();
  for (const row of expenses)
    for (const part of allocateExpenseCategories(row.amount_cents, row.category?.trim() || null, row.receipt_items))
      spent.set(part.category, (spent.get(part.category) ?? 0) + part.amountCents);

  const messages: Message[] = [];
  for (const [label, budget] of activeTargets(targets, month).budgets) {
    const used = spent.get(label) ?? 0;
    if (used * 5 < budget * 4) continue;
    const over = used > budget;
    messages.push({
      key: ["budget", month, over ? "over" : "near", label].join(":"), kind: "budgets",
      title: over ? `Budget ${label} is overschreden` : used === budget ? `Budget ${label} is op` : `Budget ${label} is bijna op`,
      body: over ? `Je gaf ${euro.format((used - budget) / 100)} te veel uit.` : `Je hebt deze maand nog ${euro.format((budget - used) / 100)}.`,
      url: "/protected/budgets",
    });
  }
  const tomorrow = addDays(today, 1);
  const payments = [
    ...fixed.filter((row) => paymentDates(row, tomorrow, tomorrow).length)
      .map((row) => ({ id: row.id, name: row.description, cents: row.amount_cents, url: "/protected/recurring-expenses" })),
    ...repayments.filter((row) => row.due_on === tomorrow)
      .map((row) => ({ id: row.id, name: "Terugbetaling aan " + row.recipient, cents: row.amount_cents, url: "/protected/planning/repayments" })),
  ];
  for (const { id, name, cents, url } of payments)
    messages.push({ key: ["payment", id, tomorrow].join(":"), kind: "payments", title: "Morgen te betalen", body: `${name}: ${euro.format(cents / 100)}`, url });
  return messages;
}
