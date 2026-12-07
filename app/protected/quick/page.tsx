import Link from "next/link";
import { Suspense } from "react";
import { PageLoader } from "../page-loader";
import { requireUser } from "../actions/require-user";
import { TransactionForm } from "../transaction-form";
import { PageHeading } from "../page-heading";
import { getSavedLabels } from "../saved-labels";
import { TransferForm } from "../transfer-form";
import { brusselsDate } from "../monthly-calendar";

const modes = [
  { key: "quick", href: "/protected/quick", label: "Uitgave" },
  { key: "income", href: "/protected/quick?entry=income", label: "Inkomst" },
  { key: "transfer", href: "/protected/quick?entry=transfer", label: "Overschrijving" },
  { key: "receipt", href: "/protected/quick?entry=receipt", label: "Bon scannen" },
] as const;

type QuickEntryProps = {
  searchParams: Promise<{ entry?: string; status?: string }>;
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
  const [{ entry, status }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const mode = modes.find(({ key }) => key === entry)?.key ?? "quick";
  const [{ data: accounts, error }, savedLabels] = await Promise.all([
    supabase.from("accounts").select("id, name").is("archived_at", null).order("created_at"),
    mode === "transfer" ? null : getSavedLabels(supabase, user.id),
  ]);

  if (error || !accounts) return <p role="alert">Je rekeningen konden niet worden geladen.</p>;
  if (accounts.length === 0) {
    return <p>Maak eerst een rekening aan in je <Link href="/protected" className="underline">overzicht</Link>.</p>;
  }

  const categories = savedLabels ?? [];

  const today = brusselsDate();

  return (
    <>
      <nav aria-label="Manier van boeken" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {modes.map(({ key, href, label }) => (
          <Link
            key={key}
            href={href}
            prefetch={false}
            aria-current={mode === key ? "page" : undefined}
            className="flex min-h-11 items-center justify-center rounded-xl border bg-card px-2 text-center text-sm font-medium aria-[current=page]:border-rose-800 aria-[current=page]:bg-rose-700 aria-[current=page]:text-white dark:aria-[current=page]:border-rose-300 dark:aria-[current=page]:bg-rose-300 dark:aria-[current=page]:text-rose-950"
          >
            {label}
          </Link>
        ))}
      </nav>
      {mode === "transfer" ? (
        accounts.length >= 2 ? (
          <div className="rounded-2xl border bg-card shadow-sm">
            <TransferForm accounts={accounts} status={status} quick defaultDate={today} />
          </div>
        ) : <p>Voeg een tweede rekening toe in je <Link href="/protected" className="underline">overzicht</Link>.</p>
      ) : <TransactionForm key={mode} accounts={accounts} categories={categories} status={status} mode={mode} defaultDate={today} />}
    </>
  );
}
