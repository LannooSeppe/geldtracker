import { CalendarClock, CircleCheck, Plus, WalletCards } from "lucide-react";
import Link from "next/link";
import { bookRepayment, removeRepayment, saveRepayment } from "./actions/repayment";
import { CalendarField } from "./calendar-field";
import { LabelField } from "./label-field";
import type { SavedLabel } from "./label-style";
import { monthDate } from "./monthly-calendar";
import type { Repayment, RepaymentDirection, RepaymentsByDirection } from "./repayments";
import { RepaymentViews } from "./repayment-views";

type Props = {
  repayments: RepaymentsByDirection | null;
  reservations: { thisMonth: number; next: number } | null;
  nextMonth: string;
  today: string;
  accounts: { id: string; name: string; type: string }[];
  labels: SavedLabel[];
  status?: string;
  initialDirection: RepaymentDirection;
};

const euro = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const monthFormat = new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" });
const dueFormat = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const input = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base";
const primary = "min-h-11 w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90";
const summary = "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-accent [&::-webkit-details-marker]:hidden";

export function RepaymentsCard({ repayments, initialDirection, ...props }: Props) {
  return (
    <section id="terugbetalingen" aria-labelledby="repayments-heading" className="min-w-0 scroll-mt-4 space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <h2 id="repayments-heading" className="flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight sm:text-xl">
        <WalletCards aria-hidden="true" className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
        Terugbetalingen
      </h2>
      <RepaymentViews key={initialDirection} initialDirection={initialDirection}
        incoming={<RepaymentPanel {...props} direction="to_receive" repayments={repayments?.to_receive ?? null} />}
        outgoing={<RepaymentPanel {...props} direction="to_pay" repayments={repayments?.to_pay ?? null} />} />
    </section>
  );
}

function RepaymentPanel({ repayments, reservations, nextMonth, today, accounts, labels, status, direction }:
  Omit<Props, "repayments" | "initialDirection"> & {
    direction: RepaymentDirection;
    repayments: RepaymentsByDirection[RepaymentDirection] | null;
  }) {
  const incoming = direction === "to_receive";
  const statusPrefix = incoming ? "receivable-" : "repayment-";
  const groups = new Map<string, Repayment[]>();
  for (const item of repayments?.open ?? []) {
    const month = incoming ? "" : item.due_on?.slice(0, 7) ?? "";
    const items = groups.get(month) ?? [];
    items.push(item);
    groups.set(month, items);
  }
  const labelsForBooking: SavedLabel[] = labels.length ? labels : [{ name: "Terugbetalingen", icon: "bank", color: "teal" }];
  const accountDefault = accounts.find((account) => account.type === "checking")?.id;

  return (
    <div className="space-y-4">
      {status === statusPrefix + "invalid" && <p role="alert" className="text-sm">Controleer de ingevulde gegevens en de datum.</p>}
      {status === statusPrefix + "failed" && <p role="alert" className="text-sm">De wijziging kon niet worden opgeslagen.</p>}
      {status === statusPrefix + "already-booked" && <p role="status" className="text-sm">Dit bedrag was al geboekt.</p>}
      {status === statusPrefix + "unavailable" && <p role="alert" className="text-sm">Dit bedrag kan niet meer worden aangepast.</p>}
      {!repayments ? (
        <p role="alert" className="text-sm text-muted-foreground">Dit overzicht kon niet worden geladen.</p>
      ) : (
        <>
          {incoming ? (
            <dl className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
              <dt className="text-sm">Totaal te ontvangen</dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums">
                {euro.format(repayments.open.reduce((total, item) => total + item.amount_cents, 0) / 100)}
              </dd>
            </dl>
          ) : reservations && (
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="min-w-0 rounded-xl bg-muted p-3">
                <dt className="text-muted-foreground">Deze maand te reserveren</dt>
                <dd className="mt-1 break-words text-base font-semibold tabular-nums">{euro.format(reservations.thisMonth / 100)}</dd>
              </div>
              <div className="min-w-0 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-950 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100">
                <dt>Gepland voor {monthFormat.format(monthDate(nextMonth))}</dt>
                <dd className="mt-1 break-words text-base font-semibold tabular-nums">{euro.format(-reservations.next / 100 || 0)}</dd>
              </div>
            </dl>
          )}
          <details className="rounded-xl border bg-background p-1.5">
            <summary className={summary}><Plus aria-hidden="true" className="h-4 w-4 shrink-0" /> {incoming ? "Te ontvangen bedrag toevoegen" : "Terugbetaling toevoegen"}</summary>
            <div className="border-t px-2 pb-2 pt-3"><RepaymentForm direction={direction} /></div>
          </details>
          {repayments.open.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {incoming ? "Je hebt niets meer te ontvangen." : "Geen openstaande terugbetalingen."}
            </p>
          )}
          {Array.from(groups, ([month, items]) => (
            <div key={month} className="space-y-2">
              {month && <h3 className="text-sm font-semibold capitalize">{monthFormat.format(monthDate(month))}</h3>}
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id} className="min-w-0 space-y-2 rounded-xl border bg-background p-3">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-semibold">{item.recipient}</p>
                        {item.description && <p className="break-words text-sm text-muted-foreground">{item.description}</p>}
                      </div>
                      <span className="font-semibold tabular-nums">{euro.format(item.amount_cents / 100)}</span>
                    </div>
                    {item.due_on && (
                      <p className={"flex items-center gap-1.5 text-xs " + (item.due_on < today ? "font-semibold text-destructive" : "text-muted-foreground")}>
                        <CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0" />
                        {item.due_on < today ? "Te laat sinds" : "Tegen"} <time dateTime={item.due_on}>{dueFormat.format(new Date(item.due_on + "T00:00:00Z"))}</time>
                      </p>
                    )}
                    <details>
                      <summary className={summary}><CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0" /> {incoming ? "Ontvangen afvinken" : "Betaald afvinken"}</summary>
                      {accounts.length ? (
                        <form action={bookRepayment} className="space-y-3 border-t pt-3">
                          <input name="id" type="hidden" value={item.id} />
                          <input name="direction" type="hidden" value={direction} />
                          <label className="block text-sm">Rekening
                            <select name="account" required defaultValue={accountDefault} className={input}>
                              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                            </select>
                          </label>
                          <label className="block text-sm">{incoming ? "Ontvangstdatum" : "Betaaldatum"}
                            <CalendarField type="date" name="paid" defaultValue={today} max={today} required />
                          </label>
                          <LabelField name="category" labels={labelsForBooking}
                            defaultValue={labelsForBooking.find((label) => label.name === "Terugbetalingen")?.name} />
                          <button type="submit" className={primary}>{incoming ? "Boek als inkomst" : "Boek als uitgave"}</button>
                        </form>
                      ) : <p className="text-sm text-muted-foreground">Voeg eerst een rekening toe om dit te boeken.</p>}
                    </details>
                    <details>
                      <summary className={summary}>Aanpassen of verwijderen</summary>
                      <div className="space-y-3 border-t pt-3">
                        <RepaymentForm item={item} direction={direction} />
                        <details>
                          <summary className={summary + " text-destructive"}>{incoming ? "Te ontvangen bedrag verwijderen" : "Terugbetaling verwijderen"}</summary>
                          <form action={removeRepayment} className="space-y-2 py-2 text-sm">
                            <input name="id" type="hidden" value={item.id} />
                            <input name="direction" type="hidden" value={direction} />
                            <label className="flex items-start gap-2">
                              <input className="mt-1" name="confirm" type="checkbox" value="yes" required /> Verwijder dit openstaande bedrag.
                            </label>
                            <button type="submit" className="min-h-11 rounded-lg border px-3 text-destructive">Verwijderen</button>
                          </form>
                        </details>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {repayments.paid.length > 0 && (
            <details className="border-t pt-2">
              <summary className={summary}><CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0" /> {incoming ? "Recent ontvangen" : "Recent afgevinkt"}</summary>
              <ul className="divide-y">
                {repayments.paid.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{item.recipient}{item.description && " · " + item.description}</p>
                      <Link href={"/protected/transactions/" + item.transaction_id + "/edit"} prefetch={false} className="underline">Bekijk boeking</Link>
                    </div>
                    <span className="tabular-nums">{euro.format(item.amount_cents / 100)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}

function RepaymentForm({ item, direction }: { item?: Repayment; direction: RepaymentDirection }) {
  const incoming = direction === "to_receive";
  const button = incoming ? "Te ontvangen bedrag toevoegen" : "Terugbetaling toevoegen";
  return (
    <form action={saveRepayment} className="space-y-3">
      <input name="direction" type="hidden" value={direction} />
      {item && <input name="id" type="hidden" value={item.id} />}
      <label className="block text-sm">{incoming ? "Van wie?" : "Aan wie?"}
        <input name="recipient" placeholder="Bijv. Robbe" defaultValue={item?.recipient} maxLength={100} required className={input} />
      </label>
      <label className="block text-sm">Waarvoor? <span className="text-muted-foreground">(optioneel)</span>
        <input name="description" placeholder="Bijv. Skireis" defaultValue={item?.description} maxLength={200} className={input} />
      </label>
      <label className="block text-sm">Bedrag in euro
        <input name="amount" inputMode="decimal" placeholder="Bijv. 338,00" required className={input}
          defaultValue={item ? (item.amount_cents / 100).toFixed(2).replace(".", ",") : undefined} />
      </label>
      <label className="block text-sm">
        {incoming ? "Verwacht tegen (optioneel)" : "Terugbetalen tegen"}
        <CalendarField key={item?.due_on} name="due" type="date" defaultValue={item?.due_on ?? undefined} required={!incoming} />
        {!incoming && <span className="mt-1 block text-muted-foreground">Het bedrag telt mee in je vrije maandbudget vanaf de gekozen betaalmaand.</span>}
      </label>
      <button type="submit" className={primary}>{item ? "Wijzigingen opslaan" : button}</button>
    </form>
  );
}
