import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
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
) {
  const { pageSize: transactionsPerPage, sort } = options;
  const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
  
    if (!user) redirect("/auth/login");
      const { data: accounts, error } = await supabase
      .from("accounts")
      .select("id, name, type, opening_balance_cents")
      .order("created_at");
    const accountId = accounts?.find((account) => account.id === filters.accountId)?.id;
    const transactionFilters = { ...filters, accountId };
    const dateRangeError = hasInvalidDateRange(transactionFilters);

    const maxPage = Math.floor(2_147_483_647 / transactionsPerPage);
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= maxPage
        ? requestedPage
        : 1;
    const offset = (page - 1) * transactionsPerPage;
    const {
      data: transactionRows,
      error: transactionError,
      count: matchingTransactionCount,
      status: transactionStatus,
    } = dateRangeError
      ? { data: null, error: null, count: null, status: null }
      : await transactionHistoryQuery(
          supabase,
          "id, account_id, type, amount_cents, description, category, transaction_date, transfer_id, receipt_items",
          transactionFilters,
          sort,
          "exact",
        ).range(offset, offset + transactionsPerPage);

    const visibleTransactions = transactionRows?.slice(0, transactionsPerPage) ?? null;
    const historyError = offset > 0 && transactionStatus === 416 ? null : transactionError;
    if (historyError) {
      console.error("Recente transacties laden", {
        code: historyError.code,
        status: transactionStatus,
      });
    }

    const photoTransactionIds = new Set<string>();
    if (visibleTransactions?.length) {
      const { data: transactionsWithPhotos } = await supabase
        .from("transactions")
        .select("id")
        .eq("user_id", user.id)
        .in("id", visibleTransactions.map((transaction) => transaction.id))
        .not("receipt_path", "is", null);

      for (const transaction of transactionsWithPhotos ?? []) {
        photoTransactionIds.add(transaction.id);
      }
    }

    const recentTransactions = visibleTransactions?.map((transaction) => ({
      ...transaction,
      hasReceiptPhoto: photoTransactionIds.has(transaction.id),
    })) ?? null;
    const hasNextTransactionPage = matchingTransactionCount === null
      ? (transactionRows?.length ?? 0) > transactionsPerPage
      : offset + transactionsPerPage < matchingTransactionCount;
  
    const accountNames = new Map(
      accounts?.map((account) => [account.id, account.name]),
    );
  
        const changes = new Map<string, number>();
          const currentMonth = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Brussels",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());

    const month =
      requestedMonth &&
      /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) &&
      requestedMonth <= currentMonth
        ? requestedMonth
        : currentMonth;
  
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    const monthlyExpenseCategories = new Map<string | null, ExpenseCategoryTotals>();
    const transactionCategories = new Set<string>();
    const receiptCategories = new Set<string>();
      const savingsGoalCents = 50_000;
    const savingsAccountIds = new Set(
      accounts?.filter((account) => account.type === "savings")
        .map((account) => account.id),
    );
  
    let monthlySavings = 0;
    const pageSize = 100;
    let balanceError = false;
  
    if (accounts?.length) {
      for (let offset = 0; ; offset += pageSize) {
        const { data, error: transactionError } = await supabase
          .from("transactions")
          .select("account_id, type, amount_cents, transaction_date, transfer_id, category, receipt_items")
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
                  if (
            transaction.transfer_id === null &&
            transaction.transaction_date.slice(0, 7) === month
          ) {
            if (transaction.type === "income") {
              monthlyIncome += transaction.amount_cents;
            } else {
              monthlyExpenses += transaction.amount_cents;
              for (const allocation of allocateExpenseCategories(
                transaction.amount_cents,
                category,
                transaction.receipt_items,
              )) {
                const totals = monthlyExpenseCategories.get(allocation.category) ?? {
                  bookedCents: 0,
                  receiptCents: 0,
                };
                totals[allocation.source] += allocation.amountCents;
                monthlyExpenseCategories.set(allocation.category, totals);
              }
            }
          }
          const change =
            transaction.type === "income"
              ? transaction.amount_cents
              : -transaction.amount_cents;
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
            transactionCategories: [...transactionCategories].sort((a, b) => a.localeCompare(b, "nl-BE")),
            receiptCategories: [...receiptCategories].sort((a, b) => a.localeCompare(b, "nl-BE")),
            currentMonth,
            month,
            monthlySavings,
            savingsGoalCents,
            savingsAccountIds,
            balanceError,
        };
    }
