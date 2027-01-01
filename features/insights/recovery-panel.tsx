import Link from "next/link";
import { requireUser } from "@/lib/supabase/require-user";
import { manage } from "./actions";
import { dateLabel, money } from "./maths";
import { btn, card, failed, note } from "./panel-ui";

export async function RecoveryPanel({ page }: { page: number }) {
  const { supabase: db, user } = await requireUser();
  const { data } = await db
    .from("tracker_history")
    .select("id,kind,title,created_at,bookings")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * 15, page * 15);
  if (!data) return failed;
  return (
    <section className={card}>

      <p className={note}>
        Alleen acties sinds deze update. Elke bevestigde reeks is een aparte
        import. Bij terugdraaien blijven bestaande boekingen behouden en
        worden de nieuwe naar de prullenbak verplaatst. Bewerkte imports
        worden geblokkeerd.
      </p>
      {!data.length && <p>Geen acties op deze pagina.</p>}
      {data.slice(0, 15).map((h) => {
        const imported = h.kind === "import";
        return (
          <details key={h.id} className="border-t py-2">
            <summary className="cursor-pointer break-words py-2 font-semibold">
              {imported ? "Bankimport" : "Prullenbak"} · {h.title}
              <span className="block text-xs font-normal text-muted-foreground">
                {new Date(h.created_at).toLocaleString("nl-BE", {
                  timeZone: "Europe/Brussels",
                })}
              </span>
            </summary>
            {(
              h.bookings as Array<{
                id: string;
                description: string;
                type: string;
                amount_cents: number;
                transaction_date: string;
                transfer_id: string | null;
              }>
            )
              .filter((b) => !b.transfer_id || b.type === "expense")
              .map((b) => (
                <p key={b.id} className="break-words py-1 text-sm">
                  {dateLabel(b.transaction_date)} · {b.description} ·{" "}
                  {money(b.amount_cents)}
                </p>
              ))}
            <form
              action={manage}
              className="mt-3 flex flex-wrap items-center gap-3 text-sm"
            >
              <input type="hidden" name="id" value={h.id} />
              <label>
                <input type="checkbox" required name="confirm" value="yes" />{" "}
                Hele reeks bevestigen
              </label>
              <button name="op" value={h.kind} className={btn}>
                {imported ? "Import terugdraaien" : "Herstellen"}
              </button>
            </form>
          </details>
        );
      })}
      <div className="flex justify-between text-sm underline">
        {page > 1 && (
          <Link href={"/protected/insights?tab=herstel&page=" + (page - 1)}>
            Vorige
          </Link>
        )}
        {data.length > 15 && (
          <Link href={"/protected/insights?tab=herstel&page=" + (page + 1)}>
            Volgende
          </Link>
        )}
      </div>
    </section>
  );
}
