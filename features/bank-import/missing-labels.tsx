"use client";

import { useState } from "react";
import { Tags } from "lucide-react";
import { card, type Draft } from "./draft";
import { LabelChoice } from "./label-choice";

const visible = 8;

// Lines with the same name get their label in one go, which keeps a long bank file quick to finish.
export function MissingLabels({ rows, labels, disabled, apply }: {
  rows: Draft[];
  labels: string[];
  disabled: boolean;
  apply: (descriptions: Set<string>, label: string) => void;
}) {
  const [all, setAll] = useState(false);
  const shops = new Map<string, number>();
  for (const row of rows)
    if (row.choice === "add" && !row.processed && !row.category.trim())
      shops.set(row.description, (shops.get(row.description) ?? 0) + 1);
  if (!shops.size) return null;
  const list = [...shops].sort((a, b) => b[1] - a[1]);
  const total = list.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section className={card}>
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Tags aria-hidden="true" size={20} className="text-primary" /> Labels kiezen</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {total === 1 ? "1 betaling heeft" : total + " betalingen hebben"} nog geen label. Kies het per naam, dan geldt het voor alle betalingen met die naam.
        </p>
      </div>
      <ul className="divide-y">
        {list.slice(0, all ? 100 : visible).map(([name, count]) => (
          <li key={name} className="grid grid-cols-2 items-center gap-3 py-2 text-sm">
            <span className="min-w-0 break-words font-medium">{name}{count > 1 && <span className="font-normal text-muted-foreground"> · {count} keer</span>}</span>
            <LabelChoice labels={labels} value="" disabled={disabled} aria-label={"Label voor " + name}
              onChange={(label) => label && apply(new Set([name]), label)} />
          </li>
        ))}
      </ul>
      {!all && list.length > visible && (
        <button type="button" onClick={() => setAll(true)} className="min-h-11 w-full rounded-xl border px-3 text-sm font-medium hover:bg-accent">Meer namen tonen</button>
      )}
      {list.length > 1 && labels.length > 0 && (
        <label className="block border-t pt-4 text-sm font-medium">
          Eén label voor alle {total} betalingen zonder label
          <LabelChoice labels={labels} value="" disabled={disabled}
            onChange={(label) => label && apply(new Set(shops.keys()), label)} />
        </label>
      )}
    </section>
  );
}
