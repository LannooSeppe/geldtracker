import { PageHeading } from "@/components/page-heading";
import { Star } from "lucide-react";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { renameCategory } from "@/features/labels/rename-category";
import { manageSavedLabel, setLabelFavorite } from "@/features/labels/actions";
import { LabelBadge } from "@/features/labels/label-badge";
import { LabelField } from "@/features/labels/label-field";
import { labelGroups, type SavedLabel } from "@/features/labels/label-style";
import { LabelStyleFields } from "@/features/labels/label-style-fields";
import { getSavedLabelColors, getSavedLabels } from "@/features/labels/saved-labels";
import { LabelPaletteProvider } from "@/features/labels/label-color-palette";
import { requireUser } from "@/lib/supabase/require-user";
import { isManagedCategory } from "@/features/labels/category-management";
import { SortableLabelList } from "@/features/labels/sortable-label-list";

type CategoriesPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default function CategoriesPage(props: CategoriesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Labels beheren" backHref="/protected/transactions" backLabel="Terug naar transacties" />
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
  const groups = labelGroups(saved ?? []);
  const favorites = saved?.filter((label) => label.favorite) ?? [];
  const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";

  return (
    <>
      <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Opgeslagen labels</h2>
        <p className="text-sm text-muted-foreground">
          Sleep aan de drie streepjes om de volgorde te wijzigen. Met de ster zet je een label bovenaan de labelkiezer.
        </p>
        {status === "label-invalid" && <p role="alert">Kies een naam van maximaal 100 tekens, een kleur en een icoon. Gemengd is gereserveerd voor gesplitste bonnetjes.</p>}
        {status === "label-parent-invalid" && <p role="alert">Kies een andere hoofdcategorie. Verplaats eventuele sublabels eerst.</p>}
        {status === "label-failed" && <p role="alert">Het label kon niet worden aangepast.</p>}
        {status === "label-favorite-failed" && <p role="alert">De favoriet kon niet worden aangepast.</p>}
        {colors === null && <p role="alert">Je eigen kleuren konden niet worden geladen.</p>}
        {saved === null ? (
          <p role="alert">Opgeslagen labels konden niet worden geladen.</p>
        ) : (
          <LabelPaletteProvider initialColors={colors ?? []}>
            {favorites.length > 0 && (
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">Favorieten</h3>
                <ul className="flex flex-wrap gap-2">
                  {favorites.map((label) => (
                    <li key={label.name} className="flex max-w-full items-center gap-1 rounded-xl border pl-2">
                      <LabelBadge label={label} />
                      <FavoriteButton label={label} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
            <SortableLabelList className="divide-y" items={groups.map(({ parent, children }) => ({
              name: parent.name,
              content: (
                <>
                  {children.length > 0 ? (
                    <details className="min-w-0 flex-1">
                      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 hover:bg-accent [&::-webkit-details-marker]:hidden">
                        <LabelBadge label={parent} />
                        <span className="shrink-0 text-xs text-muted-foreground">{children.length} {children.length === 1 ? "sublabel" : "sublabels"}</span>
                      </summary>
                      <div className="-mr-12 ml-1 border-l pl-2">
                        <EditLabel label={parent} labels={saved} hasChildren fieldClass={fieldClass} parentEditor />
                        <SortableLabelList items={children.map((label) => ({
                          name: label.name,
                          content: (
                            <>
                              <EditLabel label={label} labels={saved} fieldClass={fieldClass} />
                              <FavoriteButton label={label} />
                            </>
                          ),
                        }))} />
                      </div>
                    </details>
                  ) : <EditLabel label={parent} labels={saved} fieldClass={fieldClass} />}
                  <FavoriteButton label={parent} />
                </>
              ),
            }))} />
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
  const parents = labelGroups(labels).map(({ parent }) => parent)
    .filter((item) => !item.parentName && item.name !== label?.name);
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

function FavoriteButton({ label }: { label: SavedLabel }) {
  const favorite = Boolean(label.favorite);
  return (
    <form action={setLabelFavorite} className="shrink-0">
      <input type="hidden" name="name" value={label.name} />
      <input type="hidden" name="favorite" value={favorite ? "no" : "yes"} />
      <button
        type="submit"
        aria-label={`Favoriet: ${label.name}`}
        aria-pressed={favorite}
        title={favorite ? "Verwijder uit favorieten" : "Voeg toe aan favorieten"}
        className="grid size-11 place-items-center rounded-lg hover:bg-accent"
      >
        <Star aria-hidden="true" size={18} className={favorite ? "fill-current text-amber-700 dark:text-amber-400" : "text-muted-foreground"} />
      </button>
    </form>
  );
}

function EditLabel({ label, labels, hasChildren, fieldClass, parentEditor }: {
  label: SavedLabel; labels: SavedLabel[]; hasChildren?: boolean; fieldClass: string; parentEditor?: boolean;
}) {
  return (
    <details className="min-w-0 flex-1 rounded-lg">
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
