export const transactionSortOptions = [
  { value: "newest", label: "Nieuwste eerst" },
  { value: "oldest", label: "Oudste eerst" },
  { value: "highest", label: "Hoogste bedrag eerst" },
  { value: "lowest", label: "Laagste bedrag eerst" },
] as const;

export const transactionPageSizes = [10, 25, 50, 100] as const;

export type TransactionHistoryOptions = {
  sort: (typeof transactionSortOptions)[number]["value"];
  pageSize: (typeof transactionPageSizes)[number];
};

export const defaultTransactionHistoryOptions: TransactionHistoryOptions = {
  sort: "newest",
  pageSize: 25,
};

export function parseTransactionHistoryOptions(
  sort: string | string[] | undefined,
  size: string | string[] | undefined,
): TransactionHistoryOptions {
  return {
    sort: transactionSortOptions.find((option) => option.value === sort)?.value
      ?? defaultTransactionHistoryOptions.sort,
    pageSize: transactionPageSizes.find((option) => String(option) === size)
      ?? defaultTransactionHistoryOptions.pageSize,
  };
}
