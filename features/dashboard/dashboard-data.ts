import { accountLine, buildCalendar, recordTransfer, type CalendarBooking, type TransferRoutes } from "@/features/month/calendar-data";
import { accountCaption } from "@/features/accounts/account-caption";
import { requireUser } from "@/lib/supabase/require-user";
import { getMonthlyTargets, getSummaryPeriod } from "@/features/budgets/monthly-targets";
import { brusselsDate, isCalendarMonth, lastDayOfMonth, shiftMonth } from "@/lib/monthly-calendar";
import { getUnbookedExpenses, syncRecurringExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { getRepayments, repaymentReservations } from "@/features/repayments/repayments";
import { getSavedLabels } from "@/features/labels/saved-labels";
import type { PreviousMonth } from "@/features/month/month-comparison";
import { allocateExpenseCategories } from "@/features/month/expense-breakdown";
import { defaultTransactionHistoryOptions, type TransactionHistoryOptions } from "@/features/transactions/transaction-history-options";
import { hasInvalidDateRange, transactionHistoryQuery, type TransactionFilters } from "@/features/transactions/transaction-history";

const batchSize = 100;
const previewLength = 5;

type Total = {account_id:string; type:string; amount_cents:number; transaction_date:string; internal:boolean};
type Rollup = {totals:Total[]; labels:string[]; items:string[]};
async function summary({supabase,today}:Tracker, filters:boolean):Promise<Rollup|null> {
  const {data,error}=await supabase.rpc("tracker_rollup",{p_day:today,p_filters:filters});
  if(error || !data || !Array.isArray(data.totals) || !Array.isArray(data.labels) || !Array.isArray(data.items)) return null;
  return data;
}

async function tracker() {
  const { supabase, user } = await requireUser();
  const today = brusselsDate();
  const [{ data: allAccounts, error }, savedLabels, recurringSyncOk] = await Promise.all([
    supabase.from("accounts")
      .select("id, name, type, opening_balance_cents, archived_at")
      .eq("user_id", user.id).order("created_at"),
    getSavedLabels(supabase, user.id),
    syncRecurringExpenses(supabase),
  ]);
  const accounts = allAccounts?.filter((account) => account.archived_at === null) ?? null;
  const accountNames = new Map<string, string>(allAccounts?.map((account) => [
    account.id, account.archived_at ? account.name + " (gearchiveerd)" : accountCaption(account, accounts ?? []),
  ]));
  const savingsIds = new Set(allAccounts?.filter((account) => account.type === "savings").map((account) => account.id));
  return { supabase, user, accounts, accountNames, savingsIds, error, savedLabels, today, recurringSyncOk };
}

type Tracker = Awaited<ReturnType<typeof tracker>>;

// Both lists select a single transfer leg before counting and paging. An account
// filter already selects one leg, including transfers into the selected account.
async function historyPage(
  { supabase, user, accountNames }: Tracker,
  filters: TransactionFilters,
  requestedPage: number,
  options: TransactionHistoryOptions,
  preview: boolean,
) {
  const size = preview ? previewLength : options.pageSize;
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= Math.floor(2_147_483_647 / size)
    ? requestedPage : 1;
  const offset = (page - 1) * size;
  const accountId = filters.accountId && accountNames.has(filters.accountId) ? filters.accountId : undefined;
  const transactionFilters = { ...filters, accountId };
  const dateRangeError = hasInvalidDateRange(transactionFilters);
  const query = transactionHistoryQuery(
    supabase,
    "id, account_id, type, amount_cents, description, category, transaction_date, transfer_id, receipt_items, receipt_scanned, receipt_path",
    transactionFilters, options.sort, preview ? undefined : "exact",
  ).eq("user_id", user.id);
  if (!accountId) query.or("transfer_id.is.null,type.eq.expense");
  const { data, error, count, status } = dateRangeError
    ? { data: null, error: null, count: null, status: null }
    : await query.range(offset, offset + size - (preview ? 1 : 0));
  const historyError = offset > 0 && status === 416 ? null : error;
  if (historyError) console.error("Transacties laden", { code: historyError.code, status });
  const visible = data?.slice(0,size) ?? null;
  const routes: TransferRoutes = new Map();
  const ids = [...new Set(visible?.flatMap(row => row.transfer_id ? [row.transfer_id] : []) ?? [])];
  let routeError = false;
  if (ids.length) {
    const legs = await supabase.from("transactions").select("account_id,type,transfer_id")
      .eq("user_id",user.id).in("transfer_id",ids);
    if (!legs.data || legs.error) routeError=true;
    for(const row of legs.data ?? []) recordTransfer(routes,row);
  }
  return {
    visible, routes,
    historyError: Boolean(historyError || routeError),
    transactionFilters, dateRangeError, page,
    matchingCount: count,
    hasNextPage: count === null ? (data?.length ?? 0) > size : offset + size < count,
  };
}

function displayRows(
  rows: Awaited<ReturnType<typeof historyPage>>["visible"],
  routes: TransferRoutes,
  names: Map<string, string>,
) {
  return rows?.map(({ receipt_path, ...row }) => ({
    ...row, accountLine: accountLine(row, routes, names), hasReceiptPhoto: Boolean(receipt_path),
  })) ?? null;
}

function sorted(labels: Set<string>) {
  return [...labels].sort((a, b) => a.localeCompare(b, "nl-BE"));
}

export async function getTransactionsData(
  filters: TransactionFilters, requestedPage: number, options: TransactionHistoryOptions,
) {
  const context = await tracker();
  const { supabase, user, accountNames, today, savedLabels } = context;
  const history = historyPage(context, filters, requestedPage, options, false);
  const categories = new Set<string>();
  const receipts = new Set<string>();
  const routes: TransferRoutes = new Map();
  const compact = await summary(context,true);
  for(const name of compact?.labels ?? []) categories.add(name);
  for(const name of compact?.items ?? []) receipts.add(name);
  let labelsError = Boolean(context.error);
  for (let offset = 0; !compact; offset += batchSize) {
    const { data, error } = await supabase.from("transactions")
      .select("account_id, type, transfer_id, category, receipt_items")
      .eq("user_id", user.id).order("id").range(offset, offset + batchSize - 1);
    if (error || !data) {
      labelsError = true;
      break;
    }
    for (const row of data) {
      recordTransfer(routes, row);
      if (row.category?.trim()) categories.add(row.category);
      if (Array.isArray(row.receipt_items)) {
        for (const item of row.receipt_items) {
          if (typeof item?.category === "string" && item.category.trim()) receipts.add(item.category);
        }
      }
    }
    if (data.length < batchSize) break;
  }
  const { visible, routes: visibleRoutes, transactionFilters, ...page } = await history;
  return {
    ...page, labelsError, accountNames, filters: transactionFilters, options,
    recentTransactions: displayRows(visible, compact ? visibleRoutes : routes, accountNames),
    categories: sorted(categories), receiptCategories: sorted(receipts),
    currentMonth: today.slice(0, 7), savedLabels: savedLabels ?? [],
  };
}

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

async function readMonth({ supabase, user, savingsIds }: Tracker, month: string, detailed: boolean) {
  const totals: PreviousMonth = { month, income: 0, expenses: 0, categoryExpenses: new Map() };
  const bookings: CalendarBooking[] = [];
  const routes: TransferRoutes = new Map();
  const fixed: { id: string; date: string; description: string; amount_cents: number }[] = [];
  let savings = 0;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase.from("transactions")
      .select("id, account_id, type, amount_cents, transaction_date, transfer_id, category, receipt_items, description, receipt_path, recurring_expense_id")
      .eq("user_id", user.id).gte("transaction_date", month + "-01").lte("transaction_date", lastDayOfMonth(month))
      .order("transaction_date").order("id").range(offset, offset + batchSize - 1);
    if (error || !data) return null;
    for (const row of data) {
      const category = row.category?.trim() ? row.category : null;
      const allocations = row.type === "expense" && !row.transfer_id
        ? allocateExpenseCategories(row.amount_cents, category, row.receipt_items) : [];
      if (row.transfer_id) {
        if (!detailed) continue;
        recordTransfer(routes, row);
        if (savingsIds.has(row.account_id)) savings += row.type === "income" ? row.amount_cents : -row.amount_cents;
        if (row.type === "income") continue;
      } else if (row.type === "income") {
        totals.income += row.amount_cents;
      } else {
        totals.expenses += row.amount_cents;
        for (const part of allocations) {
          const amounts = totals.categoryExpenses.get(part.category) ?? { bookedCents: 0, receiptCents: 0 };
          amounts[part.source] += part.amountCents;
          totals.categoryExpenses.set(part.category, amounts);
        }
        if (detailed && row.recurring_expense_id) {
          fixed.push({ id: row.recurring_expense_id, date: row.transaction_date, description: row.description, amount_cents: row.amount_cents });
        }
      }
      if (detailed) bookings.push({
        id: row.id, account_id: row.account_id, type: row.type, amount_cents: row.amount_cents,
        transaction_date: row.transaction_date, transfer_id: row.transfer_id, description: row.description,
        hasReceipt: Boolean(row.receipt_path || row.receipt_items?.length),
        labels: allocations.length ? [...new Set(allocations.map((item) => item.category ?? "Zonder label"))] : [category ?? "Zonder label"],
      });
    }
    if (data.length < batchSize) break;
  }
  return { totals, bookings, routes, savings, fixed };
}

export async function getMonthData(requestedMonth?: string, compare?: string) {
  const context = await tracker();
  const { today, supabase, user, accountNames, savedLabels, recurringSyncOk } = context;
  const { month, currentMonth } = getSummaryPeriod(requestedMonth, today);
  const comparison = isCalendarMonth(compare) && compare <= currentMonth && compare !== month
    ? compare : month > "0001-01" ? shiftMonth(month, -1) : null;
  const [selected, previous, targets, planned] = await Promise.all([
    readMonth(context, month, true),
    comparison ? readMonth(context, comparison, false) : null,
    getMonthlyTargets(supabase, user.id, month),
    month === currentMonth ? getUnbookedExpenses(supabase, user.id, today) : [],
  ]);
  return {
    today, month, currentMonth, ...targets, recurringSyncOk,
    calendar: selected ? buildCalendar(selected.bookings, selected.routes, accountNames, savedLabels ?? []) : {},
    hasError: Boolean(context.error) || !selected,
    comparisonError: Boolean(comparison && !previous),
    previous: previous?.totals ?? null,
    income: selected?.totals.income ?? 0, expenses: selected?.totals.expenses ?? 0,
    expenseCategories: selected?.totals.categoryExpenses ?? new Map(),
    savings: selected?.savings ?? 0, hasSavingsAccount: context.savingsIds.size > 0,
    fixed: selected?.fixed ?? [], planned, savedLabels: savedLabels ?? [],
  };
}
