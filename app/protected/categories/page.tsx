import { PageHeading } from "../page-heading";
import { Suspense } from "react";
import { renameCategory } from "../actions/rename-category";
import { manageSavedLabel } from "../actions/saved-label";
import { getSavedLabels } from "../saved-labels";
import { requireUser } from "../actions/require-user";
import { isManagedCategory } from "../category-management";

type CategoriesPageProps = {
  searchParams: Promise<{ status?: string; count?: string }>;
};

export default function CategoriesPage(props: CategoriesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <PageHeading title="Labels beheren" backHref="/protected#recente-transacties" backLabel="Terug naar transacties" />
      <Suspense fallback={<p>Labels laden.</p>}>
        <CategoryForm {...props} />
      </Suspense>
    </main>
  );
}

async function CategoryForm({ searchParams }: CategoriesPageProps) {
  const [{ status, count }, { supabase, user }] = await Promise.all([
    searchParams, requireUser(),
  ]);

  const savedLabels = getSavedLabels(supabase, user.id);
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
  const saved = await savedLabels;
  const changed = typeof count === "string" && /^\d+$/.test(count) ? Number(count) : null;
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

  return (
    <>
      <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Opgeslagen labels</h2>
        <p className="text-sm text-muted-foreground">
          Standaardlabels staan al klaar voor transacties en bonregels. Je kunt ook eigen labels toevoegen. Als je een label hier verwijdert, verdwijnt het uit de keuzelijst en blijft het op eerdere boekingen staan.
        </p>
        {status === "label-saved" && <p role="status">Label opgeslagen.</p>}
        {status === "label-removed" && <p role="status">Label uit de keuzelijst verwijderd.</p>}
        {status === "label-invalid" && <p role="alert">Kies een naam van maximaal 100 tekens. Gemengd is gereserveerd voor gesplitste bonnetjes.</p>}
        {status === "label-failed" && <p role="alert">Het label kon niet worden aangepast.</p>}
        {saved === null ? (
          <p role="alert">Opgeslagen labels konden niet worden geladen.</p>
        ) : (
          <>
            <form action={manageSavedLabel} className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-sm">
                Nieuw label
                <input name="name" required maxLength={100} className={fieldClass} placeholder="Bijv. boodschappen" />
              </label>
              <button name="intent" value="save" className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Opslaan</button>
            </form>
            {saved.length === 0 && <p className="text-sm text-muted-foreground">Je hebt nog geen opgeslagen labels.</p>}
            <ul className="divide-y">
              {saved.map((name) => (
                <li key={name} className="flex items-center justify-between gap-3 py-1 text-sm">
                  <span className="min-w-0 break-words">{name}</span>
                  <form action={manageSavedLabel} className="shrink-0">
                    <input type="hidden" name="name" value={name} />
                    <button name="intent" value="remove" aria-label={"Verwijder " + name} className="min-h-11 rounded-lg px-2 text-sm text-destructive hover:bg-accent">Verwijderen</button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {status === "updated" && changed !== null && (
        <p role="status">{changed} {changed === 1 ? "transactie aangepast" : "transacties aangepast"}.</p>
      )}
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
          <label className="block">
            Nieuwe of bestaande naam
            <input name="to" list="category-names" required className={fieldClass} />
          </label>
          <datalist id="category-names">
            {categories.map((category) => <option key={category} value={category} />)}
          </datalist>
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
