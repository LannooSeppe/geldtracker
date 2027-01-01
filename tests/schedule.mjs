import test from "node:test";
import assert from "node:assert/strict";
import { paymentDates } from "../features/recurring-expenses/schedule.ts";
import { activeTargets, noLimitCents } from "../features/budgets/carry-over.ts";
import { summariseYear } from "../features/year/year-summary.ts";

test("payment days", () => {
  const plan = (starts_on, due_day, period) => ({ starts_on, due_day, period });
  assert.deepEqual(paymentDates(plan("2026-12-01", 31, "month"), "2027-01-01", "2027-03-31"), ["2027-01-31", "2027-02-28", "2027-03-31"]);
  assert.deepEqual(paymentDates(plan("2026-12-01", 30, "week"), "2027-01-01", "2027-01-31"), ["2027-01-06", "2027-01-13", "2027-01-20", "2027-01-27"]);
  assert.deepEqual(paymentDates(plan("2024-02-01", 29, "year"), "2025-01-01", "2028-12-31"), ["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  assert.deepEqual(paymentDates(plan("2027-02-01", 10, "week"), "2027-01-01", "2027-01-31"), []);
});
test("budgets continue until they change or stop", () => {
  const row = (month, category, amount_cents, savings_paused = false) => ({ month, category, amount_cents, savings_paused });
  const rows = [row("2026-12-01", "Eten", 100), row("2027-02-01", "Eten", 200), row("2026-12-01", "Auto", 50),
    row("2027-01-01", "Auto", noLimitCents), row("2026-12-01", "", 900, true)];
  assert.deepEqual([...activeTargets(rows, "2026-12").budgets], [["Auto", 50], ["Eten", 100]]);
  assert.deepEqual([...activeTargets(rows, "2027-01").budgets], [["Eten", 100]]);
  assert.deepEqual([...activeTargets(rows, "2027-03").budgets], [["Eten", 200]]);
  assert.equal(activeTargets(rows, "2026-12").paused, true);
  assert.deepEqual([activeTargets(rows, "2027-01").paused, activeTargets(rows, "2027-01").goalCents], [false, 900]);
  assert.equal(activeTargets(rows, "2026-11").goalCents, null);
});
test("year totals", () => {
  const b = (transaction_date, amount_cents, category = "Eten", type = "expense", receipt_items = null) => ({ transaction_date, amount_cents, category, type, receipt_items });
  const list = [b("2026-01-05", 100), b("2026-06-05", 900), b("2027-01-02", 300), b("2027-03-01", 300, "Auto"), b("2027-02-01", 5000, "Loon", "income")];
  const year = summariseYear(list, 2027, "2027-03-10");
  assert.deepEqual([year.income, year.expenses, year.average, year.previous.expenses], [5000, 600, 200, 100]);
  assert.deepEqual(year.labels.map((l) => [l.label, l.cents, l.previousCents]), [["Eten", 300, 100], ["Auto", 300, 0]]);
  assert.equal(summariseYear(list, 2026, "2027-03-10").average, 1000 / 12 | 0);
});
