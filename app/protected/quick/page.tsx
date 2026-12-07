import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "../actions/require-user";
import { TransactionForm } from "../transaction-form";
import { PageHeading } from "../page-heading";

type QuickEntryProps = {
  searchParams: Promise<{ entry?: string; status?: string }>;
};

export default function QuickEntryPage(props: QuickEntryProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-5">
      <PageHeading title="Snel boeken" backHref="/protected" backLabel="Terug naar overzicht" />
      <Suspense fallback={<p>Formulier laden.</p>}>
        <QuickEntry {...props} />
      </Suspense>
    </main>
  );
}

async function QuickEntry({ searchParams }: QuickEntryProps) {
  const [{ entry, status }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const mode = entry === "receipt" ? "receipt" : "quick";
  const [{ data: accounts, error }, { data: recentCategories }] = await Promise.all([
    supabase.from("accounts").select("id, name").order("created_at"),
    supabase.from("transactions").select("category")
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (error || !accounts) return <p role="alert">Je rekeningen konden niet worden geladen.</p>;
  if (accounts.length === 0) {
    return <p>Maak eerst een rekening aan in je <Link href="/protected" className="underline">overzicht</Link>.</p>;
  }

  const categories = [...new Set(
    (recentCategories ?? []).flatMap(({ category }) =>
      typeof category === "string" && category.trim() ? [category] : [],
    ),
  )].sort((a, b) => a.localeCompare(b, "nl-BE"));

  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());

  return (
    <>
      <nav aria-label="Manier van boeken" className="grid grid-cols-2 gap-2">
        <Link
          href="/protected/quick"
          aria-current={mode === "quick" ? "page" : undefined}
          className="flex min-h-11 items-center justify-center rounded-xl border bg-card px-2 text-center text-sm font-medium aria-[current=page]:border-teal-800 aria-[current=page]:bg-teal-700 aria-[current=page]:text-white dark:aria-[current=page]:border-teal-300 dark:aria-[current=page]:bg-teal-300 dark:aria-[current=page]:text-teal-950"
        >
          Transactie boeken
        </Link>
        <Link
          href="/protected/quick?entry=receipt"
          aria-current={mode === "receipt" ? "page" : undefined}
          className="flex min-h-11 items-center justify-center rounded-xl border bg-card px-2 text-center text-sm font-medium aria-[current=page]:border-teal-800 aria-[current=page]:bg-teal-700 aria-[current=page]:text-white dark:aria-[current=page]:border-teal-300 dark:aria-[current=page]:bg-teal-300 dark:aria-[current=page]:text-teal-950"
        >
          Bon scannen
        </Link>
      </nav>
      <TransactionForm accounts={accounts} categories={categories} status={status} mode={mode} defaultDate={today} />
    </>
  );
}
