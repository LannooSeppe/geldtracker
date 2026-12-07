import { lastDayOfMonth } from "./monthly-calendar";

export function monthlyExpensesHref(
  month: string,
  filters: { category?: string; receiptCategory?: string } = {},
  summary: { month: string; compare?: string } = { month },
) {
  const params = new URLSearchParams({
    type: "expense",
    from: month + "-01",
    to: lastDayOfMonth(month),
    month: summary.month,
  });
  if (summary.compare) params.set("compare", summary.compare);
  if (filters.category) params.set("category", filters.category);
  if (filters.receiptCategory) params.set("receiptCategory", filters.receiptCategory);
  return "/protected?" + params.toString() + "#recente-transacties";
}
