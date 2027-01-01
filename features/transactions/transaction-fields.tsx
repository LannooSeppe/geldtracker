import { AccountPicker } from "@/features/accounts/account-picker";
import type { SavedLabel } from "@/features/labels/label-style";
import { Plus } from "lucide-react";
import Link from "next/link";
import { LabelField } from "@/features/labels/label-field";
import { CalendarField } from "@/components/calendar-field";

type TransactionFieldsProps = {
  accounts: { id: string; name: string; type: string }[];
  categories?: SavedLabel[];
  defaultDate?: string;
  defaultType?: "income" | "expense";
  transaction?: {
    account_id: string;
    type: string;
    amount_cents: number;
    description: string;
    merchant: string | null;
    category: string;
    transaction_date: string;
  };
};

export function TransactionFields({
  accounts,
  categories = [],
  defaultDate,
  defaultType = "expense",
  transaction,
}: TransactionFieldsProps) {
  const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";
  const amount = transaction
    ? (transaction.amount_cents / 100).toFixed(2).replace(".", ",")
    : undefined;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 min-w-0">
          <AccountPicker accounts={accounts} defaultValue={transaction?.account_id} />
        </div>
        <label className="min-w-0 text-sm font-medium">
          Type
          <select name="type" defaultValue={transaction?.type ?? defaultType} className={fieldClass}>
            <option value="expense">Uitgave</option>
            <option value="income">Inkomst</option>
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">
          Bedrag in euro
          <input name="amount" inputMode="decimal" defaultValue={amount} placeholder="6,50" required className={fieldClass} />
        </label>
        <label className="col-span-2 min-w-0 text-sm font-medium">
          Datum
          <CalendarField key={transaction?.transaction_date ?? defaultDate} type="date" name="date"
            defaultValue={transaction?.transaction_date ?? defaultDate} required />
        </label>
      </div>

      <div className="space-y-1">
        <LabelField name="category" labels={categories} defaultValue={transaction?.category} />
        <Link href="/protected/categories" prefetch={false} className="inline-block text-xs font-medium text-primary underline underline-offset-2">
          Labels beheren
        </Link>
      </div>

      <details className="animated-disclosure rounded-xl border" open={Boolean(transaction?.description)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {transaction?.description ? "Omschrijving" : "Omschrijving toevoegen"}
        </summary>
        <label className="block px-3 pb-3 text-sm">
          Omschrijving <span className="text-muted-foreground">(optioneel)</span>
          <input name="description" defaultValue={transaction?.description} placeholder="Bijv. lunch" className={fieldClass} />
        </label>
      </details>

      <details className="animated-disclosure rounded-xl border" open={Boolean(transaction?.merchant)}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {transaction?.merchant ? "Winkel" : "Winkel toevoegen"}
        </summary>
        <label className="block px-3 pb-3 text-sm">
          Winkel <span className="text-muted-foreground">(optioneel)</span>
          <input name="merchant" defaultValue={transaction?.merchant ?? undefined} maxLength={200} className={fieldClass} />
        </label>
      </details>
    </>
  );
}
