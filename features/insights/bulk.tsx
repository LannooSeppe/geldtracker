"use client";
import { useState } from "react";
import Link from "next/link";
import { batch } from "./actions";
import { ListChecks } from "lucide-react";
type Item = {
  id: string;
  description: string;
  type: string;
  amount_cents: number;
  transaction_date: string;
  transfer_id: string | null;
};
const cash = (n: number) =>
  (n / 100).toLocaleString("nl-BE", { style: "currency", currency: "EUR" });
export function Bulk({ items, labels }: { items: Item[]; labels: string[] }) {
  const [ids, pick] = useState<string[]>([]),
    [mode, choose] = useState("label"),
    [value, enter] = useState(""),
    [busy, wait] = useState(false),
    [message, notify] = useState("");
  const selected = items.filter((t) => ids.includes(t.id)),
    one = selected[0];
  const names = value
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  const part = Math.floor((one?.amount_cents || 0) / (names.length + 1));
  const invalid =
    mode === "split"
      ? selected.length !== 1 ||
        one.type !== "expense" ||
        one.transfer_id ||
        !part ||
        !names.length ||
        names.length > 30 ||
        new Set(names.map((n) => n.toLowerCase())).size !== names.length
      : mode === "label" &&
        (!value.trim() || selected.some((t) => t.transfer_id));
  return (
    <details className="rounded-2xl border bg-background p-3">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <ListChecks size={19} className="text-primary" /> Selecteren of kosten
        delen
      </summary>
      <form
        className="space-y-3 text-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || invalid || !selected.length) return;
          wait(true);
          notify("");
          try {
            const error = await batch(
              selected.map((t) => t.id),
              mode,
              mode === "split" ? names.join(",") : value.trim(),
            );
            if (error) notify(error);
            else {
              pick([]);
              enter("");
              notify(
                mode === "split"
                  ? "Aandelen toegevoegd aan Te ontvangen."
                  : mode === "label"
                    ? "Labels aangepast."
                    : "Verplaatst naar de prullenbak.",
              );
            }
          } catch {
            notify("Controleer je transacties voor je opnieuw probeert.");
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-3">
          <select
            aria-label="Bewerking"
            value={mode}
            onChange={(e) => {
              choose(e.target.value);
              pick([]);
              enter("");
              notify("");
            }}
            className="h-11 w-full rounded-xl border bg-card px-2"
          >
            <option value="label">Label wijzigen</option>
            <option value="trash">Naar prullenbak</option>
            <option value="split">Uitgave delen</option>
          </select>
          {mode !== "split" && (
            <button
              type="button"
              className="text-primary underline"
              onClick={() =>
                pick(
                  ids.length
                    ? []
                    : items
                        .filter((t) => mode === "trash" || !t.transfer_id)
                        .map((t) => t.id),
                )
              }
            >
              {ids.length
                ? "Selectie wissen"
                : "Alles op deze pagina selecteren"}
            </button>
          )}
          <div className="max-h-72 divide-y overflow-y-auto">
            {items.map((t) => (
              <label
                key={t.id}
                className="flex min-h-12 items-center gap-2 py-2 has-[:disabled]:opacity-40"
              >
                <input
                  type={mode === "split" ? "radio" : "checkbox"}
                  name="item"
                  disabled={
                    (mode !== "trash" && !!t.transfer_id) ||
                    (mode === "split" && t.type !== "expense")
                  }
                  checked={ids.includes(t.id)}
                  onChange={(e) =>
                    pick(
                      mode === "split"
                        ? [t.id]
                        : e.target.checked
                          ? [...ids, t.id]
                          : ids.filter((id) => id !== t.id),
                    )
                  }
                />
                <span className="min-w-0 flex-1 break-words">
                  {t.description}
                  <small className="block text-muted-foreground">
                    {t.transaction_date.split("-").reverse().join("/")}
                  </small>
                </span>
                <strong>
                  {cash(
                    t.type === "expense" ? -t.amount_cents : t.amount_cents,
                  )}
                </strong>
              </label>
            ))}
          </div>
          {mode === "trash" ? (
            <p>
              Bij overschrijvingen worden beide kanten verplaatst. Herstel via Profiel → Prullenbak en imports.
            </p>
          ) : (
            <label className="block">
              {mode === "split"
                ? "Andere deelnemers, gescheiden door komma’s"
                : "Nieuw label"}
              <input
                required
                maxLength={mode === "split" ? 3050 : 100}
                list={mode === "label" ? "bulk-labels" : undefined}
                value={value}
                onChange={(e) => enter(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border bg-card px-3"
                placeholder={
                  mode === "split" ? "Charlotte, Ruben" : "Boodschappen"
                }
              />
            </label>
          )}
          {mode === "label" && (
            <p>
              Bij gemengde bonnen geldt het nieuwe label voor de hele boeking.
            </p>
          )}
          <datalist id="bulk-labels">
            {labels.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          {mode === "split" && one && (
            <p className="rounded-xl bg-accent p-3">
              Jouw aandeel {cash(one.amount_cents - part * names.length)} ·{" "}
              {cash(part)} per andere deelnemer. Afrondingscenten blijven bij
              jou. Dit maakt openstaande terugbetalingen aan. Je kunt deze
              uitgave eenmaal verdelen.
            </p>
          )}
          <label className="flex min-h-10 items-center gap-2">
            <input key={mode + ids.join() + value} required type="checkbox" />
            Ik bevestig deze bewerking voor {selected.length} transacties
          </label>
          <button
            disabled={!selected.length || !!invalid || busy}
            className="w-full rounded-xl bg-primary p-3 font-semibold text-primary-foreground disabled:opacity-40"
          >
            {busy ? "Bezig…" : "Toepassen"}
          </button>
        </fieldset>
      </form>
      {message && <p role="status">{message}</p>}
      <Link
        className="mt-3 block text-sm underline"
        href="/protected/insights?tab=herstel"
      >
        Prullenbak en imports bekijken
      </Link>
    </details>
  );
}
