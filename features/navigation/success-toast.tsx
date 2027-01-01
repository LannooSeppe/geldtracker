"use client";

import { CheckCircle2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

const messages: Record<string, Record<string, string>> = {
  "/protected": {
    added: "Rekening toegevoegd",
    "transaction-added": "Transactie opgeslagen",
    "transfer-added": "Overschrijving opgeslagen",
    "repayment-saved": "Terugbetaling opgeslagen",
    "repayment-removed": "Terugbetaling verwijderd",
    "repayment-booked": "Terugbetaling geboekt als uitgave",
    "receivable-saved": "Te ontvangen bedrag opgeslagen",
    "receivable-removed": "Te ontvangen bedrag verwijderd",
    "receivable-booked": "Ontvangst geboekt als inkomst",
  },
  "/protected/transactions": {
    "transaction-updated": "Wijzigingen opgeslagen",
    "transaction-deleted": "Transactie naar prullenbak",
    "transfer-deleted": "Overschrijving naar prullenbak",
  },
  "/protected/quick": {
    "transaction-added": "Transactie opgeslagen",
    "transfer-added": "Overschrijving opgeslagen",
  },
  "/protected/accounts": {
    added: "Rekening toegevoegd",
    "account-renamed": "Rekeningnaam aangepast",
    "account-balance-saved": "Saldo aangepast",
    "account-type-saved": "Soort rekening aangepast",
    "account-look-saved": "Rekening opgeslagen",
    "account-archived": "Rekening gearchiveerd",
    "account-restored": "Rekening teruggezet",
    "account-deleted": "Rekening verwijderd",
  },
  "/protected/recurring-expenses": {
    saved: "Vaste kost opgeslagen",
    booked: "Vaste kost geboekt",
    "recurring-paused": "Vaste kost gepauzeerd",
    "recurring-resumed": "Vaste kost hervat",
  },
  "/protected/categories": {
    "label-saved": "Label opgeslagen",
    "label-removed": "Label uit de keuzelijst verwijderd",
    updated: "Transacties verplaatst",
  },
  "/protected/month": { "period-ok": "Loonperiode opgeslagen" },
  "/protected/budgets": { saved: "Budgetinstellingen opgeslagen", "savings-paused": "Spaardoel gepauzeerd voor deze maand", "savings-resumed": "Spaardoel is weer actief" },
};

export function SuccessToast() {
  const pathname = usePathname();
  const params = useSearchParams();
  const status = params.get("status");
  const receiptSaved = status === "saved" && /^\/protected\/transactions\/[^/]+\/receipt$/.test(pathname);
  const route = pathname === "/protected/planning/repayments" ? "/protected" : pathname;
  const message = receiptSaved ? "Bonartikelen opgeslagen"
    : status && Object.hasOwn(messages, route) && Object.hasOwn(messages[route], status)
      ? messages[route][status] : null;

  useEffect(() => {
    if (!message) return;
    if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(16);
    const timer = window.setTimeout(() => {
      const current = new URL(window.location.href);
      if (current.pathname !== pathname || current.searchParams.get("status") !== status) return;
      current.searchParams.delete("status");
      window.history.replaceState(null, "", current);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [message, pathname, status]);

  return (
    <div role="status" aria-atomic="true" className="pointer-events-none fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex justify-center">
      {message && (
        <div key={pathname + status} className="success-toast flex max-w-full items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-50/90 px-4 py-3 text-sm font-semibold text-emerald-950 shadow-lg backdrop-blur-md dark:bg-emerald-950/85 dark:text-emerald-50">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" />
          {message}
        </div>
      )}
    </div>
  );
}
