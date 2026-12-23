import { Suspense } from "react";
import { requireUser } from "../actions/require-user";
import { PageHeading } from "../page-heading";
import { PageLoader } from "../page-loader";
import { getSavedLabels } from "../saved-labels";
import { syncRecurringExpenses } from "../recurring-expenses";
import { accountCaption } from "../account-caption";
import { Importer } from "./importer";
import { brusselsDate } from "../monthly-calendar";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-3 py-5 sm:p-6">
      <PageHeading title="Bankimport" backHref="/protected" backLabel="Terug" />
      <Suspense fallback={<PageLoader label="Boekingen laden" />}>
        <Content />
      </Suspense>
    </main>
  );
}
async function Content() {
  const { supabase, user } = await requireUser();
  const [accounts, labels, costs, synced, rules] = await Promise.all([
    supabase
      .from("accounts")
      .select("id,name,type")
      .eq("user_id", user.id)
      .is("archived_at", null)
      .order("created_at"),
    getSavedLabels(supabase, user.id),
    supabase
      .from("recurring_expenses")
      .select("description,amount_cents,category")
      .eq("user_id", user.id)
      .eq("active", true),
    syncRecurringExpenses(supabase),
    supabase.from("tracker_rules").select("pattern,category").eq("user_id",user.id),
  ]);
  if (!accounts.data || !labels || !costs.data || !synced || !rules.data)
    return (
      <p role="alert">
        Rekeningen, labels of vaste kosten niet beschikbaar. Probeer opnieuw.
      </p>
    );
  if (!accounts.data.length) return <p>Voeg eerst een rekening toe.</p>;
  return (
    <Importer
      rules={rules.data}
      accounts={accounts.data.map((a) => ({
        ...a,
        name: accountCaption(a, accounts.data),
      }))}
      labels={labels.map((l) => l.name)}
      fixed={costs.data}
      today={brusselsDate()}
    />
  );
}
