export type ExpenseCategoryTotals = {
  bookedCents: number;
  receiptCents: number;
};

type CategoryAllocation = {
  category: string | null;
  amountCents: number;
  source: keyof ExpenseCategoryTotals;
};

export function allocateExpenseCategories(
  amountCents: number,
  category: string | null,
  receiptItems: unknown,
): CategoryAllocation[] {
  const booked: CategoryAllocation = { category, amountCents, source: "bookedCents" };
  if (category?.trim().toLocaleLowerCase("nl-BE") !== "gemengd" || !Array.isArray(receiptItems)) {
    return [booked];
  }

  const amounts = new Map<string, number>();
  let hasPricedProduct = false;
  let assignedCents = 0;

  for (const item of receiptItems) {
    const label = item?.category;
    const lineCents = item?.lineTotalCents;
    if (typeof label !== "string" || typeof lineCents !== "number" || !Number.isSafeInteger(lineCents)) {
      continue;
    }

    const key = label.trim().toLocaleLowerCase("nl-BE");
    if (!key || key === "onbekend" || key === "gemengd" || lineCents === 0) continue;

    if (lineCents > 0 && key !== "korting" && key !== "statiegeld") {
      hasPricedProduct = true;
    }

    assignedCents += lineCents;
    const labelTotal = (amounts.get(label) ?? 0) + lineCents;
    if (!Number.isSafeInteger(assignedCents) || !Number.isSafeInteger(labelTotal)) return [booked];

    amounts.set(label, labelTotal);
  }

  // Keep the original label when the known lines cannot be reconciled with the booked amount.
  if (!hasPricedProduct || assignedCents <= 0 || assignedCents > amountCents) return [booked];

  const allocations: CategoryAllocation[] = [];
  for (const [label, cents] of amounts) {
    if (cents !== 0) allocations.push({ category: label, amountCents: cents, source: "receiptCents" });
  }

  const remainder = amountCents - assignedCents;
  if (remainder > 0) allocations.push({ ...booked, amountCents: remainder });

  return allocations;
}
