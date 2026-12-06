"use client";

import { useState } from "react";
import type { StoredReceiptItem } from "./receipt-items";

export type EditableReceiptItem = {
  id: string;
  name: string;
  category: string;
  quantity: string;
  amount: string;
};

const fieldClass = "block w-full rounded border bg-background p-2";

export function formatReceiptCents(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function ReceiptItemsEditor({ initialItems }: { initialItems: StoredReceiptItem[] }) {
  const [items, setItems] = useState<EditableReceiptItem[]>(() =>
    initialItems.map((item, index) => ({
      id: String(index),
      name: item.name,
      category: item.category,
      quantity: item.quantity === null ? "" : String(item.quantity),
      amount: item.lineTotalCents === null ? "" : formatReceiptCents(item.lineTotalCents),
    })),
  );

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Aankoopregels</legend>
      <ReceiptItemFields items={items} setItems={setItems} />
    </fieldset>
  );
}

export function ReceiptItemFields({
  items,
  setItems,
}: {
  items: EditableReceiptItem[];
  setItems: React.Dispatch<React.SetStateAction<EditableReceiptItem[]>>;
}) {
  function updateItem(id: string, field: keyof Omit<EditableReceiptItem, "id">, value: string) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  }

  return (
    <>
      {items.map((item, index) => (
        <fieldset key={item.id} className="space-y-2 rounded border p-3">
          <legend>Aankoopregel {index + 1}</legend>

          <label className="block">
            Product
            <input
              value={item.name}
              onChange={(event) => updateItem(item.id, "name", event.target.value)}
              maxLength={200}
              required
              className={fieldClass}
            />
          </label>

          <label className="block">
            Label
            <input
              value={item.category}
              onChange={(event) => updateItem(item.id, "category", event.target.value)}
              maxLength={100}
              required
              className={fieldClass}
            />
          </label>

          <label className="block">
            Aantal
            <input
              value={item.quantity}
              onChange={(event) => updateItem(item.id, "quantity", event.target.value)}
              inputMode="decimal"
              className={fieldClass}
            />
          </label>

          <label className="block">
            Regelbedrag in euro
            <input
              value={item.amount}
              onChange={(event) => updateItem(item.id, "amount", event.target.value)}
              inputMode="decimal"
              className={fieldClass}
            />
          </label>

          <button
            type="button"
            onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
            className="underline"
          >
            Verwijder aankoopregel
          </button>
        </fieldset>
      ))}

      <button
        type="button"
        onClick={() =>
          setItems((current) => [
            ...current,
            { id: crypto.randomUUID(), name: "", category: "", quantity: "", amount: "" },
          ])
        }
        className="rounded border px-3 py-2"
      >
        Aankoopregel toevoegen
      </button>

      <input type="hidden" name="receipt_items" value={JSON.stringify(items)} />
    </>
  );
}
