import { z } from "zod";

const purchaseItemsSchema = z.array(
  z.object({
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().min(1).max(100),
    quantity: z.string().trim().regex(/^(?:\d{1,6}(?:[,.]\d{1,3})?)?$/),
    amount: z.string().trim().regex(/^(?:-?\d{1,12}(?:[,.]\d{1,2})?)?$/),
  }),
).max(200);

export function parsePurchaseItems(value: FormDataEntryValue | null) {
  if (value === null) return [];

  try {
    const raw: unknown = JSON.parse(String(value));
    const result = purchaseItemsSchema.safeParse(raw);
    if (!result.success) return null;

    return result.data.map((item) => ({
      name: item.name,
      category: item.category,
      quantity: item.quantity ? Number(item.quantity.replace(",", ".")) : null,
      lineTotalCents: item.amount
        ? Math.round(Number(item.amount.replace(",", ".")) * 100)
        : null,
    }));
  } catch {
    return null;
  }
}

export const storedReceiptItemsSchema = z.array(
  z.object({
    name: z.string(),
    category: z.string(),
    quantity: z.number().nullable().default(null),
    lineTotalCents: z.number().int().nullable().default(null),
  }),
).max(200);

export type StoredReceiptItem = z.infer<typeof storedReceiptItemsSchema>[number];
