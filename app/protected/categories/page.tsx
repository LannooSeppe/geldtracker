import { PageHeading } from "../page-heading";
import { Suspense } from "react";
import { PageLoader } from "../page-loader";
import { renameCategory } from "../actions/rename-category";
import { manageSavedLabel } from "../actions/saved-label";
import { LabelBadge } from "../label-badge";
import { LabelField } from "../label-field";
import { labelGroups, type SavedLabel } from "../label-style";
import { LabelStyleFields } from "../label-style-fields";
import { getSavedLabelColors, getSavedLabels } from "../saved-labels";
import { LabelPaletteProvider } from "../label-color-palette";
import { requireUser } from "../actions/require-user";
import { isManagedCategory } from "../category-management";

type CategoriesPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default function CategoriesPage(props: CategoriesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Labels beheren" backHref="/protected#recente-transacties" backLabel="Terug naar transacties" />
      <Suspense fallback={<PageLoader label="Labels laden" />}>
        <CategoryForm {...props} />
      </Suspense>
    </main>
  );
}

async function CategoryForm({ searchParams }: CategoriesPageProps) {
  const [{ status }, { supabase, user }] = await Promise.all([
    searchParams, requireUser(),
  ]);

  const savedLabels = getSavedLabels(supabase, user.id);
  const savedColors = getSavedLabelColors(supabase, user.id);
  const labels = new Set<string>();
  let historyError = false;
  const batchSize = 100;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select("category")
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .order("id")
      .range(offset, offset + batchSize - 1);

    if (error || !data) {
      historyError = true;
      break;
    }
    for (const { category } of data) {
      if (isManagedCategory(category)) labels.add(category);
    }
    if (data.length < batchSize) break;
  }

  const categories = [...labels].sort((a, b) => a.localeCompare(b, "nl-BE"));
  const [saved, colors] = await Promise.all([savedLabels, savedColors]);
  const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";

  return (
    <>
      <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Opgeslagen labels</h2>
        <p className="text-sm text-muted-foreground">
          Open een hoofdcategorie om haar sublabels te zien. Je kunt zelf labels toevoegen of verplaatsen.
        </p>
        {status === "label-invalid" && <p role="alert">Kies een naam van maximaal 100 tekens, een kleur en een icoon. Gemengd is gereserveerd voor gesplitste bonnetjes.</p>}
        {status === "label-parent-invalid" && <p role="alert">Kies een andere hoofdcategorie. Verplaats eventuele sublabels eerst.</p>}
        {status === "label-failed" && <p role="alert">Het label kon niet worden aangepast.</p>}
        {colors === null && <p role="alert">Je eigen kleuren konden niet worden geladen.</p>}
        {saved === null ? (
          <p role="alert">Opgeslagen labels konden niet worden geladen.</p>
        ) : (
          <LabelPaletteProvider initialColors={colors ?? []}>
            <details className="rounded-xl border px-3">
              <summary className="min-h-11 cursor-pointer py-2.5 font-medium">Nieuw label toevoegen</summary>
              <form action={manageSavedLabel} className="space-y-3 pb-3">
                <label className="block text-sm">
                  Naam
                  <input name="name" required maxLength={100} className={fieldClass} placeholder="Bijv. Skimateriaal" />
                </label>
                <ParentField labels={saved} fieldClass={fieldClass} />
                <LabelStyleFields />
                <button name="intent" value="save" className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Opslaan</button>
              </form>
            </details>
            {saved.length === 0 && <p className="text-sm text-muted-foreground">Je hebt nog geen opgeslagen labels.</p>}
            <ul className="divide-y">
              {labelGroups(saved).map(({ parent, children }) => (
                <li key={parent.name} className="py-1">
                  {children.length > 0 ? (
                    <details>
                      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 hover:bg-accent [&::-webkit-details-marker]:hidden">
                        <LabelBadge label={parent} />
                        <span className="shrink-0 text-xs text-muted-foreground">{children.length} {children.length === 1 ? "sublabel" : "sublabels"}</span>
                      </summary>
                      <div className="ml-3 border-l pl-2">
                        <EditLabel label={parent} labels={saved} hasChildren fieldClass={fieldClass} parentEditor />
                        <ul>
                          {children.map((label) => (
                            <li key={label.name}><EditLabel label={label} labels={saved} fieldClass={fieldClass} /></li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : <EditLabel label={parent} labels={saved} fieldClass={fieldClass} />}
                </li>
              ))}
            </ul>
          </LabelPaletteProvider>
        )}
      </section>
      {status === "invalid" && (
        <p role="alert">Kies een categorie, vul een andere naam in en bevestig de wijziging.</p>
      )}
      {status === "failed" && (
        <p role="alert">De categorie kon niet worden aangepast.</p>
      )}
      {status === "unchanged" && (
        <p role="alert">Er konden geen transacties met dit label worden aangepast.</p>
      )}
      {historyError ? (
        <p role="alert">Je bestaande transactielabels konden niet worden geladen.</p>
      ) : categories.length === 0 ? (
        <p>Je hebt nog geen categorieën die je kunt hernoemen.</p>
      ) : (
        <form action={renameCategory} className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Hoofdlabel op oude transacties wijzigen</h2>
          <label className="block">
            Huidige categorie
            <select name="from" defaultValue="" required className={fieldClass}>
              <option value="" disabled>Kies een categorie</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <LabelField name="to" labels={saved ?? []} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
            <span>Wijzig het hoofdlabel van alle transacties in deze categorie.</span>
          </label>
          <button type="submit" className="rounded bg-primary px-4 py-2 text-primary-foreground">
            Categorie aanpassen
          </button>
        </form>
      )}
    </>
  );
}

function ParentField({ labels, fieldClass, label }: { labels: SavedLabel[]; fieldClass: string; label?: SavedLabel }) {
  const parents = labels.filter((item) => !item.parentName && item.name !== label?.name);
  return (
    <label className="block min-w-0 text-sm">
      Hoofdcategorie
      <select name="parent" defaultValue={parents.some((item) => item.name === label?.parentName) ? label?.parentName : ""} className={fieldClass}>
        <option value="">Zelf een hoofdcategorie</option>
        {parents.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
      </select>
    </label>
  );
}

function EditLabel({ label, labels, hasChildren, fieldClass, parentEditor }: {
  label: SavedLabel; labels: SavedLabel[]; hasChildren?: boolean; fieldClass: string; parentEditor?: boolean;
}) {
  return (
    <details className="rounded-lg">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 hover:bg-accent [&::-webkit-details-marker]:hidden">
        {parentEditor ? <span className="text-sm font-medium">Hoofdcategorie bewerken</span> : <LabelBadge label={label} />}
        {!parentEditor && <span className="shrink-0 text-xs text-muted-foreground">Bewerken</span>}
      </summary>
      <form action={manageSavedLabel} className="space-y-3 p-2">
        <input type="hidden" name="name" value={label.name} />
        {!hasChildren && <ParentField labels={labels} label={label} fieldClass={fieldClass} />}
        <LabelStyleFields label={label} />
        <div className="flex flex-wrap items-center gap-2">
          <button name="intent" value="save" className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Opslaan</button>
          <button name="intent" value="remove" formNoValidate aria-label={"Verwijder " + label.name}
            className="min-h-11 rounded-lg px-2 text-sm text-destructive hover:bg-accent">Verwijderen</button>
        </div>
      </form>
    </details>
  );
}
