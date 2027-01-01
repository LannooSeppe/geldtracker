"use client";

import { ChevronDown, Plus } from "lucide-react";
import { plainLabels, type SavedLabel } from "@/features/labels/label-style";
import { useState } from "react";
import { LabelField } from "@/features/labels/label-field";
import { LabelBadge } from "@/features/labels/label-badge";
import type { StoredReceiptItem } from "./receipt-items";

export type EditableReceiptItem = {
  id: string;
  name: string;
  category: string;
  quantity: string;
  amount: string;
};

const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base";
const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });

export function formatReceiptCents(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function ReceiptItemsEditor({ initialItems, labels }: { initialItems: StoredReceiptItem[]; labels: SavedLabel[] }) {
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
      <ReceiptItemFields items={items} setItems={setItems} labels={labels} />
    </fieldset>
  );
}

export function ReceiptItemFields({
  items,
  setItems,
  labels,
}: {
  labels: SavedLabel[];
  items: EditableReceiptItem[];
  setItems: React.Dispatch<React.SetStateAction<EditableReceiptItem[]>>;
}) {
  const [newItemId, setNewItemId] = useState<string>();
  const styles = new Map(labels.map((label) => [label.name, label]));

  function updateItem(id: string, field: keyof Omit<EditableReceiptItem, "id">, value: string) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  }

  return (
    <div className="space-y-3" onInvalid={(event) => {
      // Reveal fields before the browser tries to focus a missing value.
      if (!(event.target instanceof Element)) return;
      for (let details = event.target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        details.open = true;
      }
    }}>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-start gap-2">
        {items.map((item, index) => (
          <details key={item.id} open={item.id === newItemId || undefined} className="group/receipt-item min-w-0 rounded-xl border bg-background">
            <summary className="grid min-h-11 min-w-0 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1.5 rounded-xl px-3 py-2.5 hover:bg-accent [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 break-words text-sm font-medium">{item.name.trim() || `Aankoopregel ${index + 1}`}</span>
              <span className="max-w-[8rem] break-words text-right text-sm font-semibold tabular-nums">
                {item.amount && Number.isFinite(Number(item.amount.replace(",", ".")))
                  ? euro.format(Number(item.amount.replace(",", "."))) : "Geen prijs"}
              </span>
              <ChevronDown aria-hidden="true" className="h-4 w-4 text-muted-foreground group-open/receipt-item:rotate-180 motion-safe:transition-transform" />
              <span className="col-span-full flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                {item.category && <LabelBadge label={styles.get(item.category) ?? plainLabels([item.category])[0]} />}
                <span>{item.quantity ? `Aantal ${item.quantity}` : "Aantal onbekend"}</span>
              </span>
            </summary>
            <div className="space-y-3 border-t p-3">

              <label className="block text-sm">
                Product
                <input
                  value={item.name}
                  onChange={(event) => updateItem(item.id, "name", event.target.value)}
                  maxLength={200}
                  required
                  className={fieldClass}
                />
              </label>

              <LabelField labels={labels} value={item.category} onChange={(value) => updateItem(item.id, "category", value)} />

              <label className="block text-sm">
                Aantal
                <input
                  value={item.quantity}
                  onChange={(event) => updateItem(item.id, "quantity", event.target.value)}
                  inputMode="decimal"
                  className={fieldClass}
                />
              </label>

              <label className="block text-sm">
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
                className="min-h-11 rounded-lg px-2 text-sm text-destructive underline"
              >
                Verwijder aankoopregel
              </button>
            </div>
          </details>
        ))}
      </div>

      <button
        type="button"
        disabled={items.length >= 200}
        onClick={() => {
          const id = crypto.randomUUID();
          setNewItemId(id);
          setItems((current) => [
            ...current,
            { id, name: "", category: "", quantity: "", amount: "" },
          ]);
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        Aankoopregel toevoegen
      </button>

      <input type="hidden" name="receipt_items" value={JSON.stringify(items)} />
    </div>
  );
}
