import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { MonthBars } from "@/features/year/month-bars";
import { getYearData } from "@/features/year/year-data";
import { YearLabels } from "@/features/year/year-labels";
import { euro } from "@/lib/format";

type Props = { searchParams: Promise<{ year?: string }> };

const card = "min-w-0 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5";
const arrow = "grid size-11 place-items-center rounded-xl border bg-background hover:bg-accent";

export default function YearPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:space-y-6 sm:p-6">
      <PageHeading title="Jaaroverzicht" backHref="/protected/month" backLabel="Terug naar inzichten" />
      <Suspense fallback={<PageLoader label="Jaar laden" />}>
        <Year {...props} />
      </Suspense>
    </main>
  );
}

async function Year({ searchParams }: Props) {
  const { year, thisYear, firstYear, today, summary, savedLabels } = await getYearData((await searchParams).year);
  const step = (target: number, label: string, Icon: typeof ChevronLeft, possible: boolean) => possible
    ? <Link href={"/protected/year?year=" + target} prefetch={false} aria-label={label} className={arrow}><Icon aria-hidden="true" size={18} /></Link>
    : <span aria-hidden="true" className={arrow + " opacity-30"}><Icon size={18} /></span>;
  const before = summary?.previous;
  return (
    <>
      <nav aria-label="Jaren" className="flex items-center justify-between gap-2 rounded-3xl border bg-card p-3 shadow-sm">
        {step(year - 1, "Vorig jaar", ChevronLeft, year > firstYear)}
        <p className="text-xl font-bold tabular-nums">{year}</p>
        {step(year + 1, "Volgend jaar", ChevronRight, year < thisYear)}
      </nav>
      {!summary ? <p role="alert">Je jaaroverzicht kon niet worden geladen.</p>
        : !summary.income && !summary.expenses ? (
          <section className={card}><p>Je hebt in {year} nog geen transacties.</p></section>
        ) : (
          <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
            <section className={card}>
              <dl className="grid grid-cols-2 gap-y-4 tabular-nums">
                <div className="col-span-full">
                  <dt className="text-sm text-muted-foreground">{summary.income >= summary.expenses ? "Overgehouden" : "Te veel uitgegeven"}</dt>
                  <dd className="break-words text-3xl font-bold tracking-tight">{euro.format(Math.abs(summary.income - summary.expenses) / 100)}</dd>
                </div>
                <div className="min-w-0 pr-2"><dt className="text-xs text-muted-foreground">Inkomsten</dt><dd className="break-words font-semibold">{euro.format(summary.income / 100)}</dd></div>
                <div className="min-w-0 border-l pl-3"><dt className="text-xs text-muted-foreground">Uitgaven</dt><dd className="break-words font-semibold">{euro.format(summary.expenses / 100)}</dd></div>
              </dl>
              {before && (
                <p className="border-t pt-3 text-sm text-muted-foreground">
                  In {year - 1} gaf je {summary.running ? "in dezelfde periode " : ""}<strong className="tabular-nums text-foreground">{euro.format(before.expenses / 100)}</strong> uit.
                </p>
              )}
              <h2 className="border-t pt-4 text-lg font-bold">Uitgaven per maand</h2>
              <MonthBars year={year} months={summary.months} average={summary.average} today={today} />
            </section>
            <section className={card}>
              <h2 className="text-lg font-bold">Waar gaat je geld naartoe?</h2>
              {summary.labels.length ? <YearLabels year={year} labels={summary.labels} total={summary.expenses} savedLabels={savedLabels} />
                : <p className="text-sm text-muted-foreground">Nog geen uitgaven in {year}.</p>}
            </section>
          </div>
        )}
    </>
  );
}
