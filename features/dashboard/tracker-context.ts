import { getAccountSettings, withSettings } from "@/features/accounts/account-settings";
import { accountCaption } from "@/features/accounts/account-caption";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { accountLine, recordTransfer, type TransferRoutes } from "@/features/month/calendar-data";
import { syncRecurringExpenses } from "@/features/recurring-expenses/recurring-expenses";
import { hasInvalidDateRange, transactionHistoryQuery, type TransactionFilters } from "@/features/transactions/transaction-history";
import type { TransactionHistoryOptions } from "@/features/transactions/transaction-history-options";
import { brusselsDate } from "@/lib/monthly-calendar";
import { requireUser } from "@/lib/supabase/require-user";

export const batchSize = 100;
export const previewLength = 5;

export type Total = {account_id:string; type:string; amount_cents:number; transaction_date:string; internal:boolean};
export type Rollup = {totals:Total[]; labels:string[]; items:string[]};
export async function summary({supabase,today}:Tracker, filters:boolean):Promise<Rollup|null> {
  const {data,error}=await supabase.rpc("tracker_rollup",{p_day:today,p_filters:filters});
  if(error || !data || !Array.isArray(data.totals) || !Array.isArray(data.labels) || !Array.isArray(data.items)) return null;
  return data;
}

export async function tracker() {
  const { supabase, user } = await requireUser();
  const today = brusselsDate();
  const [{ data, error }, savedLabels, recurringSyncOk, settings] = await Promise.all([
    supabase.from("accounts")
      .select("id, name, type, opening_balance_cents, archived_at")
      .eq("user_id", user.id).order("created_at"),
    getSavedLabels(supabase, user.id),
    syncRecurringExpenses(supabase),
    getAccountSettings(supabase, user.id),
  ]);
  const allAccounts = data && withSettings(data, settings);
  const accounts = allAccounts?.filter((account) => account.archived_at === null) ?? null;
  const accountNames = new Map<string, string>(allAccounts?.map((account) => [
    account.id, account.archived_at ? account.name + " (gearchiveerd)" : accountCaption(account, accounts ?? []),
  ]));
  const savingsIds = new Set(allAccounts?.filter((account) => account.type === "savings").map((account) => account.id));
  return { supabase, user, accounts, accountNames, savingsIds, error, savedLabels, today, recurringSyncOk };
}

export type Tracker = Awaited<ReturnType<typeof tracker>>;

// Both lists select a single transfer leg before counting and paging. An account
// filter already selects one leg, including transfers into the selected account.
export async function historyPage(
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

export function displayRows(
  rows: Awaited<ReturnType<typeof historyPage>>["visible"],
  routes: TransferRoutes,
  names: Map<string, string>,
) {
  return rows?.map(({ receipt_path, ...row }) => ({
    ...row, accountLine: accountLine(row, routes, names), hasReceiptPhoto: Boolean(receipt_path),
  })) ?? null;
}

export function sorted(labels: Set<string>) {
  return [...labels].sort((a, b) => a.localeCompare(b, "nl-BE"));
}
