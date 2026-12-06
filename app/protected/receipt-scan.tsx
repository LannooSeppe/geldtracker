"use client";

import { useRef, useState } from "react";
import { suggestReceiptCategory } from "./receipt-categories";
import { formatReceiptCents, ReceiptItemFields, type EditableReceiptItem } from "./receipt-items-editor";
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

const fieldClass = "block w-full rounded border bg-background p-2";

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
  const [items, setItems] = useState<EditableReceiptItem[]>([]);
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
        fillInput(form, "amount", formatReceiptCents(receipt.totalCents));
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
              ? formatReceiptCents(item.lineTotalCents)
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

      <ReceiptItemFields items={items} setItems={setItems} />
    </fieldset>
  );
}