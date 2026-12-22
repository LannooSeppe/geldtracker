"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeftRight, ChevronDown, Plus, ReceiptText } from "lucide-react";

type Props = {
  status?: string;
  children: ReactNode;
  transfer: ReactNode;
};

export function BookingPanel({ status = "", children, transfer }: Props) {
  const transferError = ["transfer-invalid", "transfer-failed"].includes(status);
  const transactionError = status.startsWith("receipt-") ||
    ["transaction-invalid", "transaction-account", "transaction-failed"].includes(status);
  const [moving, setMoving] = useState(transferError);
  const choice = "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1 text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:text-sm";

  return (
    <details open={transactionError || transferError}
      className="animated-disclosure group min-w-0 rounded-2xl border bg-card open:border-primary/40">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-3 py-2 hover:bg-accent [&::-webkit-details-marker]:hidden">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Plus aria-hidden size={19} />
        </span>
        <span className="flex-1 text-sm font-semibold">Transactie of bon</span>
        {transfer && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground group-open:hidden">
          <ArrowLeftRight aria-hidden size={14} /> Overzetten
        </span>}
        <ChevronDown aria-hidden size={17} className="group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      {transfer && (
        <div role="group" aria-label="Manier van boeken" className="mx-4 mt-1 grid grid-cols-2 rounded-2xl bg-muted p-1">
          <button type="button" className={choice} aria-pressed={!moving} onClick={() => setMoving(false)}>
            <ReceiptText aria-hidden size={16} /> Transactie of bon
          </button>
          <button type="button" className={choice} aria-pressed={moving} onClick={() => setMoving(true)}>
            <ArrowLeftRight aria-hidden size={16} /> Geld overzetten
          </button>
        </div>
      )}
      <div hidden={Boolean(transfer) && moving}>{children}</div>
      {transfer && <div hidden={!moving}>{transfer}</div>}
    </details>
  );
}
