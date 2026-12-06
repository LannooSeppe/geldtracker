import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type TransactionFilters = {
  accountId?: string;
  type?: "income" | "expense" | "transfer";
};

const transactionsPerPage = 25;

export async function getDashboardData(
  filters: TransactionFilters = {},
  requestedPage = 1,
) {
  const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
  
    if (!user) redirect("/auth/login");
      const { data: accounts, error } = await supabase
      .from("accounts")
      .select("id, name, type, opening_balance_cents")
      .order("created_at");
    const accountId = accounts?.find((account) => account.id === filters.accountId)?.id;
    const transactionQuery = supabase
      .from("transactions")
      .select("id, account_id, type, amount_cents, description, category, transaction_date, receipt_items");

    if (accountId) transactionQuery.eq("account_id", accountId);

    if (filters.type === "transfer") {
      transactionQuery.not("transfer_id", "is", null);
    } else if (filters.type) {
      transactionQuery.eq("type", filters.type).is("transfer_id", null);
    }

    const maxPage = Math.floor(2_147_483_647 / transactionsPerPage);
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= maxPage
        ? requestedPage
        : 1;
    const offset = (page - 1) * transactionsPerPage;
    const { data: transactionRows, error: historyError } = await transactionQuery
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + transactionsPerPage);

    const recentTransactions = transactionRows?.slice(0, transactionsPerPage) ?? null;
    const hasNextTransactionPage = (transactionRows?.length ?? 0) > transactionsPerPage;
  
    const accountNames = new Map(
      accounts?.map((account) => [account.id, account.name]),
    );
  
        const changes = new Map<string, number>();
          const currentMonth = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Brussels",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());
  
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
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
          .select("account_id, type, amount_cents, transaction_date, transfer_id")
          .order("id")
          .range(offset, offset + pageSize - 1);
  
        if (transactionError || !data) {
          balanceError = true;
          break;
        }
  
        for (const transaction of data) {
                  if (
            transaction.transfer_id === null &&
            transaction.transaction_date.slice(0, 7) === currentMonth
          ) {
            if (transaction.type === "income") {
              monthlyIncome += transaction.amount_cents;
            } else {
              monthlyExpenses += transaction.amount_cents;
            }
          }
          const change =
            transaction.type === "income"
              ? transaction.amount_cents
              : -transaction.amount_cents;
          if (
            transaction.transfer_id !== null &&
            transaction.transaction_date.slice(0, 7) === currentMonth &&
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
            transactionFilters: { accountId, type: filters.type },
            transactionPage: page,
            hasNextTransactionPage,
            accountNames,
            changes,
            monthlyIncome,
            monthlyExpenses,
            monthlySavings,
            savingsGoalCents,
            savingsAccountIds,
            balanceError,
        };
    }
