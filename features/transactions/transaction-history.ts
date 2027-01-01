import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";
import type { TransactionHistoryOptions } from "./transaction-history-options";

export type TransactionFilters = {
  accountId?: string;
  type?: "income" | "expense" | "transfer";
  fromDate?: string;
  toDate?: string;
  description?: string;
  category?: string;
  receiptCategory?: string;
};

const filterDate = z.iso.date().refine((date) => !date.startsWith("0000"));

export function parseTransactionFilters(params: {
  account?: unknown;
  type?: unknown;
  from?: unknown;
  to?: unknown;
  q?: unknown;
  category?: unknown;
  receiptCategory?: unknown;
}): TransactionFilters {
  const { account, type, from, to, q, category, receiptCategory } = params;

  return {
    accountId: typeof account === "string" && account ? account : undefined,
    type: type === "income" || type === "expense" || type === "transfer"
      ? type
      : undefined,
    fromDate: filterDate.safeParse(from).data,
    toDate: filterDate.safeParse(to).data,
    description: typeof q === "string" ? q.replaceAll("\0", "").trim() : undefined,
    category: typeof category === "string" && category.trim()
      ? category.replaceAll("\0", "")
      : undefined,
    receiptCategory: typeof receiptCategory === "string" && receiptCategory.trim()
      ? receiptCategory.replaceAll("\0", "")
      : undefined,
  };
}

export function hasInvalidDateRange({ fromDate, toDate }: TransactionFilters) {
  return Boolean(fromDate && toDate && fromDate > toDate);
}

export function transactionHistoryQuery<Columns extends string>(
  supabase: Awaited<ReturnType<typeof createClient>>,
  columns: Columns,
  filters: TransactionFilters,
  sort: TransactionHistoryOptions["sort"],
  count?: "exact",
) {
  const query = supabase.from("transactions").select(columns, { count });

  if (filters.accountId) query.eq("account_id", filters.accountId);
  if (filters.category) query.eq("category", filters.category);
  if (filters.receiptCategory) {
    query.contains("receipt_items", JSON.stringify([{ category: filters.receiptCategory }]));
  }
  if (filters.fromDate) query.gte("transaction_date", filters.fromDate);
  if (filters.toDate) query.lte("transaction_date", filters.toDate);
  if (filters.description) {
    const pattern = filters.description.replace(/[\\%_*]/g, "\\$&");
    query.ilike("description", "%" + pattern + "%");
  }

  if (filters.type === "transfer") {
    query.not("transfer_id", "is", null);
  } else if (filters.type) {
    query.eq("type", filters.type).is("transfer_id", null);
  }

  if (sort === "highest" || sort === "lowest") {
    query.order("amount_cents", { ascending: sort === "lowest" });
  }
  const oldestFirst = sort === "oldest";

  return query
    .order("transaction_date", { ascending: oldestFirst })
    .order("created_at", { ascending: oldestFirst })
    .order("id", { ascending: oldestFirst });
}
