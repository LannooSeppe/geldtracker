import { requireUser } from "@/lib/supabase/require-user";
import { getSavedLabels } from "@/features/labels/saved-labels";
import { manage } from "./actions";
import { btn, card, Drop, failed, field, note } from "./panel-ui";

export async function RulesPanel() {
  const { supabase: db, user } = await requireUser();
  const [{ data }, labels] = await Promise.all([
    db
      .from("tracker_rules")
      .select("id,pattern,category")
      .eq("user_id", user.id)
      .order("pattern"),
    getSavedLabels(db, user.id),
  ]);
  if (!data) return failed;
  return (
    <section className={card}>

      <p className={note}>
        Als de omschrijving deze tekst bevat, krijgt de regel dit label. De
        langste overeenkomst gaat voor. Je kunt het voorstel aanpassen. Sla
        dezelfde zoektekst opnieuw op om de regel te wijzigen.
      </p>
      <form
        action={manage}
        className="grid items-end gap-3 text-sm sm:grid-cols-[1fr_1fr_auto]"
      >
        <label>
          Tekst in omschrijving
          <input
            name="pattern"
            className={field}
            placeholder="colruyt"
            minLength={2}
            maxLength={100}
            required
          />
        </label>
        <label>
          Label
          <input
            name="category"
            list="labels"
            placeholder="Boodschappen"
            className={field}
            maxLength={100}
            required
          />
        </label>
        <datalist id="labels">
          {labels?.map((l) => (
            <option key={l.name} value={l.name} />
          ))}
        </datalist>
        <button name="op" value="rule" className={btn}>
          Regel opslaan
        </button>
      </form>
      {data.map((r) => (
        <details key={r.id} className="border-t">
          <summary className="cursor-pointer break-words py-3">
            {r.pattern} → <strong>{r.category}</strong>
          </summary>
          <Drop id={r.id} op="drop-rule" />
        </details>
      ))}
    </section>
  );
}
