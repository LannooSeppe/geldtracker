import { Plus } from "lucide-react";
import { Meter } from "@/components/meter";
import { requireUser } from "@/lib/supabase/require-user";
import { getDashboardData } from "@/features/dashboard/dashboard-data";
import { manage } from "./actions";
import { money } from "./maths";
import { btn, card, Drop, failed, field, heading, note } from "./panel-ui";

type Pot = { id: string; name: string; allocated: number; goal: number };
function PotForm({ pot }: { pot?: Pot }) {
  return (
    <form action={manage} className="grid min-w-0 gap-3 text-sm sm:grid-cols-3">
      <input type="hidden" name="id" value={pot?.id || ""} />
      <label>
        Naam
        <input
          className={field}
          name="name"
          maxLength={60}
          required
          defaultValue={pot?.name}
          placeholder="Vakantie"
        />
      </label>
      <label>
        Doel (€)
        <input
          className={field}
          name="goal"
          inputMode="decimal"
          required
          defaultValue={pot ? pot.goal / 100 : ""}
        />
      </label>
      <label>
        Toegewezen (€)
        <input
          className={field}
          name="allocated"
          inputMode="decimal"
          defaultValue={pot ? pot.allocated / 100 : "0"}
        />
      </label>
      <button className={btn + " sm:col-span-3"} name="op" value="pot">
        {pot ? "Opslaan" : "Potje aanmaken"}
      </button>
    </form>
  );
}
export async function PotsPanel() {
  const { supabase: db, user } = await requireUser();
  const [{ data }, dash] = await Promise.all([
    db
      .from("tracker_pots")
      .select("id,name,goal,allocated")
      .eq("user_id", user.id)
      .order("name"),
    getDashboardData(),
  ]);
  if (!data || dash.error || dash.balanceError) return failed;
  const savings = (dash.accounts || [])
    .filter((a) => a.type === "savings")
    .reduce(
      (n, a) => n + a.opening_balance_cents + (dash.changes.get(a.id) || 0),
      0,
    );
  const left = savings - data.reduce((s, p) => s + p.allocated, 0);
  return (
    <>
      <section className={card}>
        <h2 className={heading}>Je spaargeld verdelen</h2>
        <p className="text-2xl font-bold text-primary">
          {money(Math.abs(left))}{" "}
          {left < 0 ? "te veel toegewezen" : "nog te verdelen"}
        </p>
        <p className={note}>
          Totaal op actieve spaarrekeningen {money(savings)}. Potjes verdelen
          dit bedrag virtueel. Je rekeningen en maanddoel blijven ongewijzigd.
        </p>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {(data as Pot[]).map((p) => (
          <section key={p.id} className={card}>
            <h2 className={heading + " break-words"}>{p.name}</h2>
            <p>
              {money(p.allocated)} van {money(p.goal)}
            </p>
            <Meter label={p.name} amount={p.allocated} limit={p.goal}
              color={p.allocated >= p.goal ? "bg-emerald-500" : undefined} />
            <p className={note}>
              {p.goal <= p.allocated
                ? "Doel bereikt"
                : money(p.goal - p.allocated) + " te gaan"}
            </p>
            <details>
              <summary className="cursor-pointer py-2 text-sm text-primary">
                Potje beheren
              </summary>
              <PotForm pot={p} />
              <Drop op="drop-pot" id={p.id} />
            </details>
          </section>
        ))}
      </div>
      <details key={data.length} open={!data.length || undefined} className="group rounded-3xl border border-dashed bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-3xl px-4 text-sm font-semibold text-primary hover:bg-accent [&::-webkit-details-marker]:hidden">
          <Plus aria-hidden="true" size={17} className="group-open:rotate-45" /> Potje toevoegen
        </summary>
        <div className="p-4 pt-1"><PotForm /></div>
      </details>
    </>
  );
}
