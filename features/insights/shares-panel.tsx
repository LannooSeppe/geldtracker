import Link from "next/link";
import { requireUser } from "@/lib/supabase/require-user";
import { manage } from "./actions";
import { dateLabel, money } from "./maths";
import { btn, card, failed, note } from "./panel-ui";

export async function SharesPanel() {
  const { supabase: db, user } = await requireUser();
  const { data } = await db
    .from("tracker_shares")
    .select(
      "booking,own_cents,transactions(description,amount_cents,transaction_date)",
    )
    .eq("user_id", user.id);
  if (!data) return failed;
  return (
    <section className={card}>

      <p className={note}>
        Kies bij Transacties ‘Selecteren of kosten delen’ en daarna ‘Uitgave
        delen’. De hele betaling blijft op je rekening. Je eigen aandeel zie
        je hieronder.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link className={btn} href="/protected/transactions?type=expense">
          Uitgave kiezen
        </Link>
        <Link
          href="/protected/planning/repayments?repaymentView=receive#terugbetalingen"
          className="py-2 underline"
        >
          Te ontvangen
        </Link>
      </div>
      {data.map((r) => {
        const t = Array.isArray(r.transactions)
          ? r.transactions[0]
          : r.transactions;
        return (
          t && (
            <div className="border-t pt-3" key={r.booking}>
              <strong>
                {t.description} · {dateLabel(t.transaction_date)}
              </strong>
              <p className={note}>
                {money(t.amount_cents)} betaald · {money(r.own_cents)} eigen
                aandeel · {money(t.amount_cents - r.own_cents)} verdeeld
              </p>
              <form action={manage} className="mt-2 text-sm">
                <input type="hidden" name="id" value={r.booking} />
                <label>
                  <input
                    type="checkbox"
                    name="confirm"
                    value="yes"
                    required
                  />{" "}
                  Verwijder ook alle openstaande terugbetalingen van deze
                  verdeling
                </label>
                <button
                  className="block min-h-11 text-primary underline"
                  name="op"
                  value="unshare"
                >
                  Verdeling terugdraaien
                </button>
              </form>
            </div>
          )
        );
      })}
    </section>
  );
}
