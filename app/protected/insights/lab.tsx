"use client";
import { useState } from "react";
import { money, perDay, dateLabel } from "./maths";
import { parseAmountCents } from "../actions/parse-amount-cents";
import Link from "next/link";
export function Lab({
  available,
  days,
  pace,
}: {
  available: number;
  days: number;
  pace: number;
}) {
  const [purchase, set] = useState("");
  const amount = parseAmountCents(purchase || "0", { allowNegative: false });
  const left = available - (amount || 0);
  return (
    <section className="space-y-4 rounded-3xl border border-primary/25 bg-gradient-to-br from-accent via-card to-card p-5">
      <p className="text-sm font-semibold">
        Per dag tot het einde van de maand
      </p>
      <div className="text-4xl font-bold tracking-tight text-primary">
        {money(perDay(available, days))}
      </div>
      <p className="text-sm">
        {money(available)} vrij · {days} {days === 1 ? "dag" : "dagen"}{" "}
        inclusief vandaag
      </p>
      <div className="rounded-2xl border bg-background/70 p-4">
        <label className="block text-sm font-semibold">
          Wat als ik iets koop?
          <input
            inputMode="decimal"
            value={purchase}
            onChange={(e) => set(e.target.value)}
            className="mt-2 h-11 w-full rounded-xl border bg-card px-3 text-base"
            placeholder="Bedrag in euro"
          />
        </label>
        <div aria-live="polite" className="mt-3 space-y-2 text-sm">
          {amount === null ? (
            "Vul een positief bedrag in met maximaal twee decimalen."
          ) : (
            <>
              <p className="flex flex-wrap justify-between gap-2">
                <span>{left < 0 ? "Tekort" : "Resterend"}</span>
                <strong>{money(Math.abs(left))}</strong>
              </p>
              <p className="flex flex-wrap justify-between gap-2">
                Per dag na aankoop <strong>{money(perDay(left, days))}</strong>
              </p>
              <p className="flex flex-wrap justify-between gap-2">
                Geschat vrij op maandultimo{" "}
                <strong>{money(left - pace * (days - 1))}</strong>
              </p>
            </>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Simulatie zonder boeking. De schatting trekt vanaf morgen {money(pace)}{" "}
        per dag af, op basis van de afgelopen 28 dagen zonder geregistreerde
        vaste kosten of interne overschrijvingen. Gepland inkomen telt niet
        extra mee.
      </p>
    </section>
  );
}
export type Price = {
  name: string;
  store: string;
  date: string;
  price: number;
  id: string;
};
export function Prices({ rows }: { rows: Price[] }) {
  const [query, set] = useState("");
  const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
  const products = new Map<string, Price[]>();
  for (const r of rows) {
    const k = norm(r.name);
    if (!k.includes(norm(query))) continue;
    const group = products.get(k) || [];
    group.push(r);
    products.set(k, group);
  }
  const [limit, more] = useState(15);
  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold">
        Product zoeken
        <input
          type="search"
          placeholder="Bijvoorbeeld melk"
          className="mt-2 h-12 w-full rounded-xl border bg-card px-4"
          value={query}
          onChange={(e) => {
            set(e.target.value);
            more(15);
          }}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        Laatste prijs per winkel uit je eigen bonnen. Enkel positieve bedragen
        met een gekende hoeveelheid. Vergelijk dezelfde verpakking en eenheid.
        Losse kortingen zijn niet verrekend.
      </p>
      {!products.size && (
        <p>
          Geen passende aankoopregels. Voeg een bon toe met productnaam,
          hoeveelheid en regelbedrag.
        </p>
      )}
      {[...products.values()]
        .sort((a, b) => b.length - a.length)
        .slice(0, limit)
        .map((group) => {
          const stores = [...new Set(group.map((row) => norm(row.store)))]
            .map((k) => group.find((r) => norm(r.store) === k)!)
            .sort((a, b) => a.price - b.price);
          return (
            <section
              key={group[0].name}
              className="rounded-2xl border bg-card p-4"
            >
              <h2 className="mb-2 break-words font-bold">{group[0].name}</h2>
              {stores.map((r, i) => (
                <div
                  key={r.store}
                  className="flex flex-wrap justify-between gap-2 border-t py-3 text-sm"
                >
                  <span>
                    {r.store} · {dateLabel(r.date)}
                  </span>
                  <strong
                    className={
                      i === 0 && stores.length > 1 ? "text-primary" : ""
                    }
                  >
                    {money(r.price)} / eenheid
                  </strong>
                </div>
              ))}
              <details>
                <summary className="cursor-pointer py-2 text-sm text-primary">
                  Prijsgeschiedenis ({group.length})
                </summary>
                {group.map((r, i) => (
                  <Link
                    className="block break-words py-2 text-sm underline"
                    key={i}
                    href={"/protected/transactions/" + r.id + "/receipt"}
                  >
                    {dateLabel(r.date)} · {r.store} · {money(r.price)}
                  </Link>
                ))}
              </details>
            </section>
          );
        })}
      {limit < products.size && (
        <button
          className="w-full rounded-xl border p-3"
          onClick={() => more(limit + 15)}
        >
          Meer producten
        </button>
      )}
    </div>
  );
}
