import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/components/meter";
import type { SavedLabel } from "@/features/labels/label-style";
import { LabelTile } from "@/features/labels/label-tile";
import { euro } from "@/lib/format";
import type { YearLabel } from "./year-summary";

const percent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 0 });

function difference(cents: number, before: number) {
  if (!before) return "";
  const change = cents - before;
  if (!change) return " · evenveel als vorig jaar";
  return " · " + euro.format(Math.abs(change) / 100) + (change > 0 ? " meer" : " minder") + " dan vorig jaar";
}

export function YearLabels({ year, labels, total, savedLabels }: {
  year: number; labels: YearLabel[]; total: number; savedLabels: SavedLabel[];
}) {
  function row({ label, cents, bookedCents, previousCents }: YearLabel) {
    const name = label ?? "Zonder label";
    const style = savedLabels.find((saved) => saved.name === label) ?? { name, color: "slate" as const, icon: "tag" as const };
    const params = new URLSearchParams({ type: "expense", from: year + "-01-01", to: year + "-12-31" });
    if (label) params.set(bookedCents ? "category" : "receiptCategory", label);
    return (
      <li key={name}>
        <Link href={"/protected/transactions?" + params} prefetch={false} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-accent">
          <LabelTile label={style} />
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 break-words font-semibold">{name}</span>
              <span className="font-semibold tabular-nums">{euro.format(cents / 100)}</span>
            </span>
            <Meter label={name} amount={cents} limit={labels[0].cents} />
            <span className="block text-xs text-muted-foreground">{percent.format(cents / total)} van je uitgaven{difference(cents, previousCents)}</span>
          </span>
          <ChevronRight aria-hidden="true" size={17} className="shrink-0 text-muted-foreground" />
        </Link>
      </li>
    );
  }
  return (
    <>
      <ul className="divide-y rounded-2xl border">{labels.slice(0, 8).map(row)}</ul>
      {labels.length > 8 && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center justify-center text-sm font-medium text-primary">Nog {labels.length - 8} labels tonen</summary>
          <ul className="divide-y rounded-2xl border">{labels.slice(8).map(row)}</ul>
        </details>
      )}
    </>
  );
}
