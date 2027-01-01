import { batchSize, displayRows, historyPage, sorted, summary, tracker } from "@/features/dashboard/tracker-context";
import { recordTransfer, type TransferRoutes } from "@/features/month/calendar-data";
import type { TransactionFilters } from "./transaction-history";
import type { TransactionHistoryOptions } from "./transaction-history-options";

export async function getTransactionsData(
  filters: TransactionFilters, requestedPage: number, options: TransactionHistoryOptions,
) {
  const context = await tracker();
  const { supabase, user, accountNames, today, savedLabels } = context;
  const history = historyPage(context, filters, requestedPage, options, false);
  const largest = supabase.from("transactions").select("amount_cents").eq("user_id", user.id)
    .order("amount_cents", { ascending: false }).limit(1);
  const categories = new Set<string>();
  const receipts = new Set<string>();
  const routes: TransferRoutes = new Map();
  const [compact, { data: top }] = await Promise.all([summary(context,true), largest]);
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
    highestCents: top?.[0]?.amount_cents ?? 0,
    currentMonth: today.slice(0, 7), savedLabels: savedLabels ?? [],
  };
}
