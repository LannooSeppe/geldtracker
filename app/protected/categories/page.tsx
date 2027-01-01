import { Suspense } from "react";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { LabelManager } from "@/features/labels/label-manager";
import { getLabelUsage } from "@/features/labels/label-usage";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { requireUser } from "@/lib/supabase/require-user";

type Props = { searchParams: Promise<{ status?: string }> };

const problems = new Map([
  ["label-invalid", "Kies een naam van maximaal 100 tekens, een kleur en een icoon. De naam Gemengd is gereserveerd voor bonnen met meerdere labels."],
  ["label-parent-invalid", "Kies een ander hoofdlabel. Verplaats eventuele sublabels eerst."],
  ["label-failed", "Het label kon niet worden aangepast. Probeer opnieuw."],
  ["label-favorite-failed", "De favoriet kon niet worden aangepast. Probeer opnieuw."],
  ["invalid", "Kies een ander label om de transacties naartoe te verplaatsen."],
  ["failed", "De transacties konden niet worden verplaatst. Probeer opnieuw."],
  ["unchanged", "Er stonden geen transacties meer op dit label."],
]);

export default function CategoriesPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4 sm:p-6">
      <PageHeading title="Labels" backHref="/protected/profile" backLabel="Terug naar profiel" />
      <p className="text-sm text-muted-foreground">
        Met labels zie je waar je geld naartoe gaat. Een hoofdlabel bundelt sublabels, en labels met een ster staan bovenaan als je iets boekt.
      </p>
      <Suspense fallback={<PageLoader label="Labels laden" />}>
        <Labels {...props} />
      </Suspense>
    </main>
  );
}

async function Labels({ searchParams }: Props) {
  const [{ status = "" }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const [labels, usage] = await Promise.all([getSavedLabels(supabase, user.id), getLabelUsage(supabase, user.id)]);
  return (
    <>
      {problems.has(status) && <p role="alert" className="rounded-xl border border-destructive/60 bg-card p-3 text-sm">{problems.get(status)}</p>}
      {!usage && <p role="alert" className="text-sm">Het aantal transacties per label kon niet worden geladen.</p>}
      {labels
        ? <LabelManager labels={labels} usage={usage && Object.fromEntries(usage)} />
        : <p role="alert">Je labels konden niet worden geladen. Probeer opnieuw.</p>}
    </>
  );
}
