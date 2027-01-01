import type { TransactionFilters } from "./transaction-history";
import { defaultTransactionHistoryOptions, type TransactionHistoryOptions } from "./transaction-history-options";

const euros = (cents?: number) => (cents ? (cents / 100).toFixed(2).replace(/\.00$/, "") : "");

// The page and the live filter bar build the same address, so they always agree on what is active.
export function transactionParams(filters: TransactionFilters, options: TransactionHistoryOptions) {
  const params = new URLSearchParams();
  for (const [key, value] of [
    ["account", filters.accountId],
    ["type", filters.type],
    ["from", filters.fromDate],
    ["to", filters.toDate],
    ["q", filters.description],
    ["category", filters.category],
    ["receiptCategory", filters.receiptCategory],
    ["min", euros(filters.minCents)],
    ["max", euros(filters.maxCents)],
    ["sort", options.sort === defaultTransactionHistoryOptions.sort ? "" : options.sort],
    ["size", options.pageSize === defaultTransactionHistoryOptions.pageSize ? "" : String(options.pageSize)],
  ]) if (key && value) params.set(key, value);
  return params;
}
