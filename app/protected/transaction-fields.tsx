type TransactionFieldsProps = {
  accounts: { id: string; name: string }[];
  categories?: string[];
  defaultDate?: string;
  transaction?: {
    account_id: string;
    type: string;
    amount_cents: number;
    description: string;
    category: string;
    transaction_date: string;
  };
};

export function TransactionFields({
  accounts,
  categories = [],
  defaultDate,
  transaction,
}: TransactionFieldsProps) {
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";
  const amount = transaction
    ? (transaction.amount_cents / 100).toFixed(2).replace(".", ",")
    : undefined;

  return (
    <>
      <label className="block">
        Rekening
        <select name="account_id" defaultValue={transaction?.account_id} className={fieldClass}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        Type
        <select name="type" defaultValue={transaction?.type} className={fieldClass}>
          <option value="expense">Uitgave</option>
          <option value="income">Inkomst</option>
        </select>
      </label>

      <label className="block">
        Bedrag in euro
        <input
          name="amount"
          inputMode="decimal"
          defaultValue={amount}
          placeholder="6,50"
          required
          className={fieldClass}
        />
      </label>

      <label className="block">
        Omschrijving
        <input
          name="description"
          defaultValue={transaction?.description}
          placeholder="Bijv. lunch"
          required
          className={fieldClass}
        />
      </label>

      <label className="block">
        Label
        <input
          name="category"
          list={categories.length ? "transaction-category-options" : undefined}
          defaultValue={transaction?.category}
          placeholder="Bijv. eten & drinken"
          required
          className={fieldClass}
        />
      </label>

      {categories.length > 0 && (
        <datalist id="transaction-category-options">
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
      )}

      <label className="block">
        Datum
        <input
          type="date"
          name="date"
          defaultValue={transaction?.transaction_date ?? defaultDate}
          required
          className={fieldClass}
        />
      </label>
    </>
  );
}
