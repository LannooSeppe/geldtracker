import { getMonthlyTargets } from "@/features/budgets/monthly-targets";
import { recordTransfer, type TransferRoutes } from "@/features/month/calendar-data";
import { getUnbookedExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { getRepayments, repaymentReservations } from "@/features/repayments/repayments";
import { defaultTransactionHistoryOptions } from "@/features/transactions/transaction-history-options";
import { shiftMonth } from "@/lib/monthly-calendar";
import { batchSize, displayRows, historyPage, sorted, summary, tracker } from "./tracker-context";

export async function getDashboardData() {
  const context = await tracker();
  const { supabase, user, accounts, accountNames, savingsIds, savedLabels, today, error, recurringSyncOk } = context;
  const month = today.slice(0, 7);
  const nextMonth = shiftMonth(month, 1);
  const checking = accounts?.filter((account) => account.type === "checking") ?? [];
  const checkingIds = new Set(checking.map((account) => account.id));
  const pending = Promise.all([
    historyPage(context, {}, 1, defaultTransactionHistoryOptions, true),
    getMonthlyTargets(supabase, user.id, month),
    getRepayments(supabase, user.id),
    checking.length ? getUnbookedExpenses(supabase, user.id, today) : null,
  ]);

  const routes: TransferRoutes = new Map();
  const changes = new Map<string, number>();
  const categories = new Set<string>();
  let checkingBalance = checking.reduce((sum, account) => sum + account.opening_balance_cents, 0);
  let savings = 0;
  let income = 0;
  let expenses = 0;
  let balanceError = false;
  // Older databases still work until the migration is applied.
  const compact = await summary(context,false);
  for (const label of compact?.labels ?? []) categories.add(label);
  for (let offset = 0; accountNames.size; offset += batchSize) {
    const { data, error } = compact
      ? {data:compact.totals.map(({internal,...total})=>({...total,transfer_id:internal ? "internal" : null,category:""})),error:null}
      : await supabase.from("transactions")
        .select("account_id, type, amount_cents, transaction_date, transfer_id, category")
        .eq("user_id", user.id).order("id").range(offset, offset + batchSize - 1);
    if (error || !data) {
      balanceError = true;
      break;
    }
    for (const row of data) {
      if (!compact) recordTransfer(routes, row);
      if (row.category?.trim()) categories.add(row.category);
      const change = row.type === "income" ? row.amount_cents : -row.amount_cents;
      changes.set(row.account_id, (changes.get(row.account_id) ?? 0) + change);
      const thisMonth = row.transaction_date.startsWith(month + "-");
      if (row.transaction_date <= today) {
        if (checkingIds.has(row.account_id)) checkingBalance += change;
        if (thisMonth && row.transfer_id && savingsIds.has(row.account_id)) savings += change;
      }
      if (thisMonth && !row.transfer_id) {
        if (row.type === "income") income += row.amount_cents;
        else expenses += row.amount_cents;
      }
    }
    if (compact || data.length < batchSize) break;
  }
  const [history, targets, repayments, planned] = await pending;
  const reservations = repayments ? repaymentReservations(repayments.to_pay.open, month, nextMonth) : null;
  return {
    accounts, error, balanceError, changes, income, expenses, savedLabels, month, today, nextMonth,
    repayments, reservations, transactionCategories: sorted(categories),
    recentTransactions: displayRows(history.visible, compact ? history.routes : routes, accountNames),
    historyError: history.historyError,
    availableBudget: {
      checking: !error && !balanceError && checkingIds.size ? checkingBalance : null,
      planned, repaymentReserve: reservations?.thisMonth ?? null,
      nextRepaymentReserve: reservations?.next ?? 0, nextMonth, recurringSyncOk,
      savingsRemaining: !savingsIds.size ? 0 : targets.targetsError ? null
        : targets.savingsPaused ? 0 : Math.max(0, targets.savingsGoalCents - savings),
    },
  };
}
