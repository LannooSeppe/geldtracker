import { quickEntries as modes } from "@/features/navigation/quick-entries";
import Link from "next/link";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { getAccountSettings, withSettings } from "@/features/accounts/account-settings";
import { requireUser } from "@/lib/supabase/require-user";
import { TransactionForm } from "@/features/transactions/transaction-form";
import { PageHeading } from "@/components/page-heading";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { TransferForm } from "@/features/transactions/transfer-form";
import { brusselsDate } from "@/lib/monthly-calendar";
import { z } from "zod";

type QuickEntryProps = {
  searchParams: Promise<{ entry?: string; status?: string; copy?: string }>;
};

export default function QuickEntryPage(props: QuickEntryProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-5">
      <PageHeading title="Snel boeken" backHref="/protected" backLabel="Terug naar overzicht" />
      <Suspense fallback={<PageLoader label="Formulier laden" />}>
        <QuickEntry {...props} />
      </Suspense>
    </main>
  );
}

async function QuickEntry({ searchParams }: QuickEntryProps) {
  const [{ entry, status, copy }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const mode = modes.find(({ key }) => key === entry)?.key ?? "quick";
  const [{ data, error }, savedLabels, settings, source] = await Promise.all([
    supabase.from("accounts").select("id, name, type").eq("user_id", user.id).is("archived_at", null).order("created_at"),
    mode === "transfer" ? null : getSavedLabels(supabase, user.id),
    getAccountSettings(supabase, user.id),
    copy && z.guid().safeParse(copy).success ? supabase.from("transactions")
      .select("account_id, type, description, merchant, category, amount_cents")
      .eq("user_id", user.id).eq("id", copy).is("transfer_id", null).maybeSingle() : null,
  ]);
  const accounts = data && withSettings(data, settings);

  if (error || !accounts) return <p role="alert">Je rekeningen konden niet worden geladen.</p>;
  if (accounts.length === 0) {
    return <p>Maak eerst een rekening aan via <Link href="/protected/accounts" className="underline">Rekeningen beheren</Link>.</p>;
  }

  const categories = savedLabels ?? [];

  const today = brusselsDate();
  const original = source?.data;
  // Receipt lines and the photo belong to the old purchase, so a mixed label has to be chosen again.
  const copied = original && {
    ...original,
    account_id: accounts.some(({ id }) => id === original.account_id) ? original.account_id : "",
    category: original.category?.trim().toLocaleLowerCase("nl-BE") === "gemengd" ? "" : original.category,
    transaction_date: today,
    receipt_items: null,
  };

  return (
    <>
      <nav aria-label="Manier van boeken" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {modes.map(({ key, href, label }) => (
          <Link
            key={key}
            href={href}
            prefetch={false}
            aria-current={mode === key ? "page" : undefined}
            className="flex min-h-11 items-center justify-center rounded-xl border bg-card px-2 text-center text-sm font-medium aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      {copied && <p role="status" className="rounded-xl border bg-accent p-3 text-sm">Kopie van {copied.description || "je transactie"}. Kijk het bedrag en de datum na en sla op.</p>}
      {source && !copied && <p role="alert" className="text-sm">Deze transactie kon niet worden gekopieerd.</p>}
      {mode==="quick"&&!copied&&<a href="/offline.html" className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline">Offline boeken →</a>}
      {mode === "transfer" ? (
        accounts.length >= 2 ? (
          <div className="rounded-2xl border bg-card shadow-sm">
            <TransferForm accounts={accounts} status={status} defaultDate={today} />
          </div>
        ) : <p>Voeg een tweede rekening toe via <Link href="/protected/accounts" className="underline">Rekeningen beheren</Link>.</p>
      ) : <TransactionForm key={mode + (copy ?? "")} copied={copied ?? undefined} accounts={accounts} categories={categories} status={status} mode={mode} defaultDate={today} />}
    </>
  );
}
