import Link from "next/link";
import { euro } from "@/lib/format";

const short = new Intl.DateTimeFormat("nl-BE", { month: "narrow", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("nl-BE", { month: "long", timeZone: "UTC" });
const whole = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function MonthBars({ year, months, average, today }: {
  year: number; months: { income: number; expenses: number }[]; average: number; today: string;
}) {
  const highest = Math.max(1, ...months.map((month) => month.expenses));
  const top = months.findIndex((month) => month.expenses === highest);
  return (
    <div className="space-y-3">
      <div className="relative pt-6">
        <ol className="relative grid h-44 grid-cols-12 items-end gap-1 border-b sm:gap-2">
          {average > 0 && (
            <li aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-foreground/40"
              style={{ bottom: (100 * average) / highest + "%" }} />
          )}
          {months.map(({ expenses }, index) => {
            const key = year + "-" + String(index + 1).padStart(2, "0");
            const name = long.format(new Date(key + "-01T00:00:00Z"));
            const side = index < 2 ? "left-0" : index > 9 ? "right-0" : "left-1/2 -translate-x-1/2";
            const bar = (
              <>
                {expenses > 0 && (
                  <span className="mx-auto block w-full max-w-6 rounded-t bg-primary group-hover:opacity-80"
                    style={{ height: `max(3px, ${(100 * expenses) / highest}%)` }} />
                )}
                <span className={"pointer-events-none absolute bottom-full z-20 mb-1 hidden whitespace-nowrap rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg group-hover:block group-focus-visible:block " + side}>
                  <span className="block first-letter:uppercase">{name}</span>
                  <strong className="tabular-nums">{euro.format(expenses / 100)}</strong>
                </span>
              </>
            );
            const box = "group relative flex h-full flex-col justify-end";
            return (
              <li key={key} className="relative h-full">
                {index === top && expenses > 0 && (
                  <span aria-hidden="true" className={"absolute bottom-full whitespace-nowrap text-xs tabular-nums text-muted-foreground " + side}>
                    {whole.format(expenses / 100)}
                  </span>
                )}
                {key > today.slice(0, 7) ? <span className={box} /> : (
                  <Link href={"/protected/month?month=" + key} prefetch={false} className={box + " rounded-t hover:bg-accent"}
                    aria-label={name + ": " + euro.format(expenses / 100) + " uitgegeven"}>{bar}</Link>
                )}
              </li>
            );
          })}
        </ol>
        <div aria-hidden="true" className="mt-1 grid grid-cols-12 gap-1 text-center text-xs uppercase text-muted-foreground sm:gap-2">
          {months.map((_, index) => <span key={index}>{short.format(new Date(Date.UTC(year, index, 1)))}</span>)}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        De stippellijn is je gemiddelde: <strong className="tabular-nums text-foreground">{euro.format(average / 100)}</strong> per maand. Tik op een maand om ze te openen.
      </p>
      <details className="group rounded-2xl border px-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Bekijk als tabel</summary>
        <table className="mb-2 w-full text-right text-xs tabular-nums sm:text-sm">
          <thead className="text-muted-foreground">
            <tr><th className="py-2 text-left font-medium">Maand</th><th className="font-medium">In</th><th className="font-medium">Uit</th><th className="font-medium">Over</th></tr>
          </thead>
          <tbody className="divide-y">
            {months.map(({ income, expenses }, index) => (income || expenses) ? (
              <tr key={index}>
                <th scope="row" className="py-2 text-left font-normal first-letter:uppercase">{long.format(new Date(Date.UTC(year, index, 1)))}</th>
                <td>{euro.format(income / 100)}</td><td>{euro.format(expenses / 100)}</td><td>{euro.format((income - expenses) / 100)}</td>
              </tr>
            ) : null)}
          </tbody>
        </table>
      </details>
    </div>
  );
}
