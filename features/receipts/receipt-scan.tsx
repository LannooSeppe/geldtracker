"use client";

import type { SavedLabel } from "@/features/labels/label-style";
import { TrayContext } from "./receipt-tray";
import { useContext, useCallback, useEffect, useRef, useState } from "react";
import { receiptLabelSuggestion } from "@/features/labels/label-field";
import { suggestReceiptCategory } from "./receipt-categories";
import { formatReceiptCents, ReceiptItemFields, type EditableReceiptItem } from "./receipt-items-editor";
import { ReceiptInput } from "./receipt-input";

type ScannedReceipt = {
  possibleDuplicate?:boolean;previousLabel?:string;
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

function fillInput(
  form: HTMLFormElement,
  name: string,
  value: string,
  onlyIfEmpty = false,
) {
  const input = form.elements.namedItem(name);
  if (input instanceof HTMLInputElement && (!onlyIfEmpty || !input.value)) {
    if (name === "date") {
      // The calendar mirrors this field in React state.
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setValue?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      input.value = value;
    }
    if (name === "merchant" || name === "description") {
      const details = input.closest("details");
      if (details) details.open = true;
    }
  }
}

export function ReceiptScan({ labels }: { labels: SavedLabel[] }) {
  const tray=useContext(TrayContext);
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const scanRequestRef = useRef<AbortController | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [items, setItems] = useState<EditableReceiptItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [receiptScanned, setReceiptScanned] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const changePhoto = useCallback((nextPhoto: File | null) => {
    scanRequestRef.current?.abort();
    setPhoto(nextPhoto);
    setError("");
    setMessage("");
    setReceiptScanned(false);
    if (receiptScanned) setItems([]);
  }, [receiptScanned]);

  useEffect(() => {
    const form = fieldset.current?.form;
    function reset() {
      setItems([]);
      setReceiptScanned(false);
    }
    function guardScan(event: Event) {
      if (scanRequestRef.current) event.preventDefault();
    }
    form?.addEventListener("reset", reset);
    form?.addEventListener("submit", guardScan);
    return () => {
      form?.removeEventListener("reset", reset);
      form?.removeEventListener("submit", guardScan);
      scanRequestRef.current?.abort();
    };
  }, []);

  async function scanReceipt(form: HTMLFormElement | null) {
    if (!form || !photo || scanRequestRef.current) return;

    const request = new AbortController();
    scanRequestRef.current = request;

    setError("");
    setMessage("");

    const body = new FormData();
    body.set("receipt", photo);
    setScanning(true);

    try {
      const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await photo.arrayBuffer()))).join(".");
      if(tray?.seen.has(fingerprint)&&!confirm("Deze foto is al gescand in deze sessie. Nogmaals AI gebruiken?"))return;
      const response = await fetch("/api/receipts/scan", {
        method: "POST",
        body,
        signal: request.signal,
      });

      if (response.redirected) throw new Error("Log opnieuw in om de bon te scannen.");

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? `Scannen is mislukt (${response.status}).`);
      }

      const receipt: ScannedReceipt = await response.json();
      if (request.signal.aborted) return;

      tray?.seen.add(fingerprint);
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

      const labelSelect = form.elements.namedItem("category");
      if (labelSelect instanceof HTMLSelectElement) {
        labelSelect.dispatchEvent(new CustomEvent(receiptLabelSuggestion, {
          detail: suggestReceiptCategory(receipt.items)==="Gemengd"?"Gemengd":receipt.previousLabel||suggestReceiptCategory(receipt.items),
        }));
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
      setReceiptScanned(true);

      setMessage(
        receipt.possibleDuplicate?"Mogelijk al geboekt. Er staat al een uitgave met dezelfde datum en hetzelfde bedrag. Controleer je transacties.":receipt.currency === "EUR"
          ? "Bon gescand. Controleer het bedrag en kies een rekening."
          : "Scan klaar. De valuta was niet herkenbaar als euro. Vul bedragen zelf in euro in.",
      );
    } catch (problem) {
      if (!request.signal.aborted) {
        setError(problem instanceof Error ? problem.message : "Scannen is mislukt.");
      }
    } finally {
      scanRequestRef.current = null;
      setScanning(false);
    }
  }

  return (
    <fieldset ref={fieldset} aria-busy={scanning} className="min-w-0 space-y-3">
      <legend className="sr-only">Bon en aankoopregels</legend>
      {receiptScanned && <input type="hidden" name="receipt_scanned" value="yes" />}

      <ReceiptInput disabled={scanning} onPhotoChange={changePhoto} />

      {photo && (
        <button
          type="button"
          disabled={scanning||receiptScanned}
          onClick={(event) => void scanReceipt(event.currentTarget.form)}
          className="min-h-11 rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60"
        >
          {scanning ? "Bon wordt gescand…" : receiptScanned?"Bon gescand":"Bon scannen"}
        </button>
      )}

      {scanning && <p role="status">Even geduld. We lezen je foto uit.</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <label className="flex items-center gap-2">
        <input type="checkbox" name="keep_receipt" value="yes" />
        Foto bij de transactie bewaren
      </label>

      <details className="rounded-xl border bg-card">
        <summary className={"flex min-h-11 cursor-pointer items-center rounded-xl px-3 py-2 text-sm font-semibold " +
          (items.length > 0 ? "bg-primary/10 text-primary hover:bg-primary/20" : "hover:bg-accent")}>
          {items.length > 0 ? `Bekijk bonartikelen (${items.length})` : "Aankoopregels toevoegen"}
        </summary>
        <div className="border-t p-3">
          <ReceiptItemFields items={items} setItems={setItems} labels={labels} />
        </div>
      </details>
    </fieldset>
  );
}
