import Link from "next/link";
import { Suspense } from "react";
import { renameCategory } from "../actions/rename-category";
import { requireUser } from "../actions/require-user";
import { isManagedCategory } from "../category-management";

type CategoriesPageProps = {
  searchParams: Promise<{ status?: string; count?: string }>;
};

export default function CategoriesPage(props: CategoriesPageProps) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-5">
      <Link href="/protected#recente-transacties" className="text-sm underline">
        Terug naar transacties
      </Link>
      <h1 className="text-3xl font-bold">Categorieën beheren</h1>
      <Suspense fallback={<p>Categorieën laden.</p>}>
        <CategoryForm {...props} />
      </Suspense>
    </main>
  );
}

async function CategoryForm({ searchParams }: CategoriesPageProps) {
  const [{ status, count }, { supabase, user }] = await Promise.all([
    searchParams, requireUser(),
  ]);

  const labels = new Set<string>();
  const batchSize = 100;
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select("category")
      .eq("user_id", user.id)
      .is("transfer_id", null)
      .order("id")
      .range(offset, offset + batchSize - 1);

    if (error || !data) return <p role="alert">Je categorieën konden niet worden geladen.</p>;
    for (const { category } of data) {
      if (isManagedCategory(category)) labels.add(category);
    }
    if (data.length < batchSize) break;
  }

  const categories = [...labels].sort((a, b) => a.localeCompare(b, "nl-BE"));
  const changed = typeof count === "string" && /^\d+$/.test(count) ? Number(count) : null;
  const fieldClass = "mt-1 block w-full rounded border bg-background p-2";

  return (
    <>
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
      {categories.length === 0 ? (
        <p>Je hebt nog geen categorieën die je kunt hernoemen.</p>
      ) : (
        <form action={renameCategory} className="space-y-4 rounded-lg border p-4">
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
