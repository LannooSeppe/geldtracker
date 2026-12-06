"use client";

import { useRef, useState } from "react";
import { suggestReceiptCategory } from "./receipt-categories";
import { ReceiptInput } from "./receipt-input";

type ScannedReceipt = {
  merchant: string | null;
  date: string | null;
  currency: string | null;
  totalCents: number | null;
  items: {
    name: string;
    category: string;
    quantity: number | null;
    lineTotalCents: number | null;
  }[];
};

type EditableItem = {
  id: string;
  name: string;
  category: string;
  quantity: string;
  amount: string;
};

const fieldClass = "block w-full rounded border bg-background p-2";

function formatCents(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function fillInput(
  form: HTMLFormElement,
  name: string,
  value: string,
  onlyIfEmpty = false,
) {
  const input = form.elements.namedItem(name);
  if (input instanceof HTMLInputElement && (!onlyIfEmpty || !input.value)) {
    input.value = value;
  }
}

export function ReceiptScan() {
  const [items, setItems] = useState<EditableItem[]>([]);
  const lastSuggestedCategory = useRef("");
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function scanReceipt(form: HTMLFormElement | null) {
    if (!form || scanning) return;

    setError("");
    setMessage("");

    const photos = new FormData(form)
      .getAll("receipt")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (photos.length !== 1) {
      setError("Neem een foto of kies één bestand om te scannen.");
      return;
    }

    const body = new FormData();
    body.set("receipt", photos[0]);
    setScanning(true);

    try {
      const response = await fetch("/api/receipts/scan", {
        method: "POST",
        body,
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? `Scannen is mislukt (${response.status}).`);
      }

      const receipt: ScannedReceipt = await response.json();

      if (receipt.merchant) {
        fillInput(form, "merchant", receipt.merchant);
        fillInput(form, "description", `Aankoop bij ${receipt.merchant}`, true);
      }
      if (receipt.date && /^\d{4}-\d{2}-\d{2}$/.test(receipt.date)) {
        fillInput(form, "date", receipt.date);
      }
      if (receipt.currency === "EUR" && receipt.totalCents !== null) {
        fillInput(form, "amount", formatCents(receipt.totalCents));
      }

      const categoryInput = form.elements.namedItem("category");
      if (
        categoryInput instanceof HTMLInputElement &&
        (!categoryInput.value.trim() || categoryInput.value === lastSuggestedCategory.current)
      ) {
        const category = suggestReceiptCategory(receipt.items);
        categoryInput.value = category;
        lastSuggestedCategory.current = category;
      }

      setItems(
        receipt.items.map((item) => ({
          id: crypto.randomUUID(),
          name: item.name,
          category: item.category,
          quantity: item.quantity === null ? "" : String(item.quantity),
          amount:
            receipt.currency === "EUR" && item.lineTotalCents !== null
              ? formatCents(item.lineTotalCents)
              : "",
        })),
      );

      setMessage(
        receipt.currency === "EUR"
          ? "Scan klaar. Kijk het totaal en de aankoopregels na vóór je opslaat."
          : "Scan klaar. De valuta was niet herkenbaar als euro. Vul bedragen zelf in euro in.",
      );
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Scannen is mislukt.");
    } finally {
      setScanning(false);
    }
  }

  function updateItem(id: string, field: keyof Omit<EditableItem, "id">, value: string) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  }

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Bon en aankoopregels</legend>

      <fieldset disabled={scanning}>
        <ReceiptInput />
      </fieldset>

      <button
        type="button"
        disabled={scanning}
        onClick={(event) => void scanReceipt(event.currentTarget.form)}
        className="rounded border px-3 py-2"
      >
        {scanning ? "Bon scannen…" : "Bon scannen"}
      </button>

      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <label className="block">
        Winkel
        <input name="merchant" maxLength={200} className={fieldClass} />
      </label>

      <label className="flex items-center gap-2">
        <input type="checkbox" name="keep_receipt" value="yes" />
        Originele foto bewaren
      </label>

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
    </fieldset>
  );
}