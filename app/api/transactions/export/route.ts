import { createClient } from "@/lib/supabase/server";
import {
  hasInvalidDateRange,
  parseTransactionFilters,
  transactionHistoryQuery,
} from "@/features/transactions/transaction-history";
import { parseTransactionHistoryOptions } from "@/features/transactions/transaction-history-options";

const cacheHeaders = { "Cache-Control": "private, no-store" };
const batchSize = 500;

function csvText(value: string) {
  // Excel can interpret text starting with formula markers.
  const trimmedStart = value.trimStart();
  const startsWithFormula = /^[=+\-@]/.test(trimmedStart.normalize("NFKC"));
  const text = startsWithFormula ? "\t" + trimmedStart : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return new Response("Log in om je transacties te downloaden.", {
      status: 401,
      headers: cacheHeaders,
    });
  }

  const params = new URL(request.url).searchParams;
  const filters = parseTransactionFilters(Object.fromEntries(params));
  const { sort } = parseTransactionHistoryOptions(params.get("sort") ?? undefined, undefined);

  if (hasInvalidDateRange(filters)) {
    return new Response("Kies een einddatum op of na de begindatum.", {
      status: 400,
      headers: cacheHeaders,
    });
  }

  const { data: accounts, error: accountError } = await supabase
    .from("accounts")
    .select("id, name")
    .order("created_at");

  if (accountError || !accounts) {
    return new Response("Het downloaden is mislukt.", { status: 500, headers: cacheHeaders });
  }

  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  if (filters.accountId && !accountNames.has(filters.accountId)) {
    return new Response("Deze rekening is niet beschikbaar.", {
      status: 400,
      headers: cacheHeaders,
    });
  }

  const rows = ["Datum;Rekening;Type;Omschrijving;Categorie;Bedrag (EUR)"];

  for (let offset = 0; ; offset += batchSize) {
    const result = await transactionHistoryQuery(
      supabase,
      "account_id, type, amount_cents, description, category, transaction_date, transfer_id",
      filters,
      sort,
    ).eq("user_id", user.id).range(offset, offset + batchSize - 1);

    if (offset > 0 && result.status === 416) break;

    if (result.error || !result.data) {
      return new Response("Het downloaden is mislukt.", { status: 500, headers: cacheHeaders });
    }

    for (const transaction of result.data) {
      const isExpense = transaction.type === "expense";
      const type = transaction.transfer_id
        ? "Overschrijving"
        : isExpense ? "Uitgave" : "Inkomst";
      const cents = isExpense ? -transaction.amount_cents : transaction.amount_cents;

      rows.push([
        csvText(transaction.transaction_date),
        csvText(accountNames.get(transaction.account_id) ?? "Rekening"),
        csvText(type),
        csvText(transaction.description ?? ""),
        csvText(transaction.category ?? ""),
        (cents / 100).toFixed(2).replace(".", ","),
      ].join(";"));
    }

    if (result.data.length < batchSize) break;
  }

  return new Response("\ufeff" + rows.join("\r\n") + "\r\n", {
    headers: {
      ...cacheHeaders,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="geldtracker-transacties.csv"',
    },
  });
}
