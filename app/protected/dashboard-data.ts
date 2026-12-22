import { accountLine, buildCalendar, recordTransfer, type CalendarBooking, type TransferRoutes } from "./calendar-data";
import { accountCaption } from "./account-caption";
import { requireUser } from "./actions/require-user";
import { getMonthlyTargets, getSummaryPeriod } from "./monthly-targets";
import { brusselsDate, isCalendarMonth, shiftMonth } from "./monthly-calendar";
import { getUnbookedExpenses, syncRecurringExpenses } from "./recurring-expenses";
import { getRepayments, repaymentReservations } from "./repayments";
import { getSavedLabels } from "./saved-labels";
import type { PreviousMonth } from "./month-comparison";
import { allocateExpenseCategories, type ExpenseCategoryTotals } from "./expense-breakdown";
import {
  defaultTransactionHistoryOptions,
  type TransactionHistoryOptions,
} from "./transaction-history-options";

import {
  hasInvalidDateRange,
  transactionHistoryQuery,
  type TransactionFilters,
} from "./transaction-history";

export async function getDashboardData(
  filters: TransactionFilters = {},
  requestedPage = 1,
  options: TransactionHistoryOptions = defaultTransactionHistoryOptions,
  requestedMonth?: string,
  comparisonMonth?: string,
) {
  const { pageSize: transactionsPerPage, sort } = options;
  const { supabase, user } = await requireUser();
    const recurringSyncOk = await syncRecurringExpenses(supabase);
    const savedLabels = getSavedLabels(supabase, user.id);
    const { data: allAccounts, error } = await supabase
      .from("accounts")
      .select("id, name, type, opening_balance_cents, archived_at")
      .eq("user_id", user.id)
      .order("created_at");
    const accounts = allAccounts?.filter((account) => account.archived_at === null) ?? null;
    const accountId = allAccounts?.find((account) => account.id === filters.accountId)?.id;
    const transactionFilters = { ...filters, accountId };
    const dateRangeError = hasInvalidDateRange(transactionFilters);

    const today = brusselsDate();
    const { currentMonth, month } = getSummaryPeriod(requestedMonth, today);
    const repaymentsPromise = getRepayments(supabase, user.id);
    const nextMonth = shiftMonth(currentMonth, 1);
    const targets = getMonthlyTargets(supabase, user.id, month);
    const currentTargets = month === currentMonth ? targets : getMonthlyTargets(supabase, user.id, currentMonth);
    const checkingAccounts = accounts?.filter((account) => account.type === "checking") ?? [];
    const checkingIds = new Set(checkingAccounts.map((account) => account.id));
    const plannedExpenses = checkingAccounts.length ? getUnbookedExpenses(supabase, user.id, today) : null;

    const maxPage = Math.floor(2_147_483_647 / transactionsPerPage);
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= maxPage
        ? requestedPage
        : 1;
    const offset = (page - 1) * transactionsPerPage;
    const historyQuery = transactionHistoryQuery(
      supabase,
      "id, account_id, type, amount_cents, description, category, transaction_date, transfer_id, receipt_items, receipt_scanned, receipt_path",
      transactionFilters,
      sort,
      "exact",
    ).eq("user_id", user.id);
    // Pick one leg before counting and paging. An account filter already selects one leg.
    if (!accountId) historyQuery.or("transfer_id.is.null,type.eq.expense");
    const {
      data: transactionRows,
      error: transactionError,
      count: matchingTransactionCount,
      status: transactionStatus,
    } = dateRangeError
      ? { data: null, error: null, count: null, status: null }
      : await historyQuery.range(offset, offset + transactionsPerPage);

    const visibleTransactions = transactionRows?.slice(0, transactionsPerPage) ?? null;
    const historyError = offset > 0 && transactionStatus === 416 ? null : transactionError;
    if (historyError) {
      console.error("Recente transacties laden", {
        code: historyError.code,
        status: transactionStatus,
      });
    }

    const routes: TransferRoutes = new Map();
    const monthBookings: CalendarBooking[] = [];
    const hasNextTransactionPage = matchingTransactionCount === null
      ? (transactionRows?.length ?? 0) > transactionsPerPage
      : offset + transactionsPerPage < matchingTransactionCount;
  
    const accountNames = new Map(
      allAccounts?.map((account) => [account.id, account.archived_at ? account.name + " (gearchiveerd)" : accountCaption(account, accounts ?? [])]),
    );
  
    const changes = new Map<string, number>();
    let checkingBalance = checkingAccounts.reduce((sum, account) => sum + account.opening_balance_cents, 0);
    let currentSavings = 0;
    const selectedComparison = isCalendarMonth(comparisonMonth) && comparisonMonth <= currentMonth && comparisonMonth !== month
      ? comparisonMonth
      : month > "0001-01" ? shiftMonth(month, -1) : null;
    const previous: PreviousMonth | null = selectedComparison ? {
      month: selectedComparison,
      income: 0,
      expenses: 0,
      categoryExpenses: new Map(),
    } : null;
  
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    const monthlyExpenseCategories = new Map<string | null, ExpenseCategoryTotals>();
    const transactionCategories = new Set<string>();
    const receiptCategories = new Set<string>();
    const savingsAccountIds = new Set(
      allAccounts?.filter((account) => account.type === "savings")
        .map((account) => account.id),
    );
  
    let monthlySavings = 0;
    const pageSize = 100;
    let balanceError = false;
  
    if (allAccounts?.length) {
      for (let offset = 0; ; offset += pageSize) {
        const { data, error: transactionError } = await supabase
          .from("transactions")
          .select("id, account_id, type, amount_cents, transaction_date, transfer_id, category, receipt_items, description, receipt_path")
          .eq("user_id", user.id)
          .order("id")
          .range(offset, offset + pageSize - 1);
  
        if (transactionError || !data) {
          balanceError = true;
          break;
        }
  
        for (const transaction of data) {
          const category = transaction.category?.trim() ? transaction.category : null;
          if (category !== null) transactionCategories.add(category);
          if (Array.isArray(transaction.receipt_items)) {
            for (const item of transaction.receipt_items) {
              if (typeof item?.category === "string" && item.category.trim()) {
                receiptCategories.add(item.category);
              }
            }
          }
          const transactionMonth = transaction.transaction_date.slice(0, 7);
          recordTransfer(routes, transaction);
          if (transactionMonth === month && (!transaction.transfer_id || transaction.type === "expense")) {
            const allocations = transaction.type === "expense" && !transaction.transfer_id
              ? allocateExpenseCategories(transaction.amount_cents, category, transaction.receipt_items)
              : [];
            monthBookings.push({
              id: transaction.id,
              account_id: transaction.account_id,
              type: transaction.type,
              transfer_id: transaction.transfer_id,
              amount_cents: transaction.amount_cents,
              transaction_date: transaction.transaction_date,
              description: transaction.description,
              hasReceipt: Boolean(transaction.receipt_path || transaction.receipt_items?.length),
              labels: allocations.length
                ? [...new Set(allocations.map((item) => item.category ?? "Zonder label"))]
                : [category ?? "Zonder label"],
            });
            if (transaction.transfer_id === null && transaction.type === "income") {
              monthlyIncome += transaction.amount_cents;
            } else if (transaction.transfer_id === null) {
              monthlyExpenses += transaction.amount_cents;
              for (const allocation of allocations) {
                const totals = monthlyExpenseCategories.get(allocation.category) ?? {
                  bookedCents: 0,
                  receiptCents: 0,
                };
                totals[allocation.source] += allocation.amountCents;
                monthlyExpenseCategories.set(allocation.category, totals);
              }
            }
          }
          if (previous && transaction.transfer_id === null && transactionMonth === previous.month) {
            if (transaction.type === "income") {
              previous.income += transaction.amount_cents;
            } else {
              previous.expenses += transaction.amount_cents;
              for (const allocation of allocateExpenseCategories(
                transaction.amount_cents,
                category,
                transaction.receipt_items,
              )) {
                const totals = previous.categoryExpenses.get(allocation.category) ?? { bookedCents: 0, receiptCents: 0 };
                totals[allocation.source] += allocation.amountCents;
                previous.categoryExpenses.set(allocation.category, totals);
              }
            }
          }
          const change =
            transaction.type === "income"
              ? transaction.amount_cents
              : -transaction.amount_cents;
          if (transaction.transaction_date <= today) {
            if (checkingIds.has(transaction.account_id)) checkingBalance += change;
            if (transaction.transfer_id !== null && transactionMonth === currentMonth && savingsAccountIds.has(transaction.account_id)) {
              currentSavings += change;
            }
          }
          if (
            transaction.transfer_id !== null &&
            transaction.transaction_date.slice(0, 7) === month &&
            savingsAccountIds.has(transaction.account_id)
          ) {
            monthlySavings += change;
          }
          changes.set(
            transaction.account_id,
            (changes.get(transaction.account_id) ?? 0) + change,
          );
        }
  
        if (data.length < pageSize) break;
      }
    }
    const recentTransactions = visibleTransactions?.map(({ receipt_path, ...transaction }) => ({
      ...transaction,
      accountLine: accountLine(transaction, routes, accountNames),
      hasReceiptPhoto: Boolean(receipt_path),
    })) ?? null;
    const resolvedLabels = await savedLabels;
    const calendar = buildCalendar(monthBookings, routes, accountNames, resolvedLabels ?? []);
        const thisMonthTargets = await currentTargets;
        const repayments = await repaymentsPromise;
        const reservations = repayments ? repaymentReservations(repayments.to_pay.open, currentMonth, nextMonth) : null;
        return {
            accounts,
            error,
            recentTransactions,
            historyError,
            transactionFilters,
            dateRangeError,
            transactionPage: page,
            hasNextTransactionPage,
            matchingTransactionCount,
            accountNames,
            changes,
            monthlyIncome,
            monthlyExpenses,
            monthlyExpenseCategories,
            previous,
            savedLabels: resolvedLabels,
            calendar,
            transactionCategories: [...transactionCategories].sort((a, b) => a.localeCompare(b, "nl-BE")),
            receiptCategories: [...receiptCategories].sort((a, b) => a.localeCompare(b, "nl-BE")),
            currentMonth,
            today,
            month,
            monthlySavings,
            ...await targets,
            savingsAccountIds,
            balanceError,
            repayments,
            reservations,
            nextMonth,
            availableBudget: {
              checking: !error && !balanceError && checkingIds.size ? checkingBalance : null,
              planned: await plannedExpenses,
              repaymentReserve: reservations?.thisMonth ?? null,
              nextRepaymentReserve: reservations?.next ?? 0,
              nextMonth,
              recurringSyncOk,
              savingsRemaining: savingsAccountIds.size === 0 ? 0
                : thisMonthTargets.targetsError ? null
                : thisMonthTargets.savingsPaused ? 0 : Math.max(0, thisMonthTargets.savingsGoalCents - currentSavings),
            },
        };
    }
