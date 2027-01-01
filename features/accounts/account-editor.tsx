import { ArrowDown, ArrowUp, ChevronDown, ScanLine, ReceiptText } from "lucide-react";
import Link from "next/link";
import { labelColors, labelSwatches, type LabelColor } from "@/features/labels/label-style";
import { euro } from "@/lib/format";
import { AccountIcon } from "./account-icon";
import { accountIcons, type AccountIconName, type AccountSettings } from "./account-settings";
import { changeAccountType, manageAccount, moveAccount, renameAccount, saveAccountLook } from "./actions";

const field = "mt-1 block h-11 w-full min-w-0 rounded-xl border bg-background px-3";
const save = "min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground";
const shortcut = "flex min-h-11 flex-auto items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-accent";

export function AccountEditor({ account, caption, balance, canLook, first, last, lastSavings }: {
  account: { id: string; name: string; type: string } & AccountSettings;
  caption: string;
  balance: number | null;
  canLook: boolean;
  first: boolean;
  last: boolean;
  lastSavings: boolean;
}) {
  const query = "?account=" + encodeURIComponent(account.id);
  const color = account.color ?? "rose";
  return (
    <li className="min-w-0 space-y-3 rounded-3xl border bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <AccountIcon account={account} className="size-11" />
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-semibold">{caption}</h2>
          <p className="text-sm text-muted-foreground">
            {account.type === "savings" ? "Spaarrekening" : "Zichtrekening"}{account.digits ? " · •••• " + account.digits : ""}
          </p>
          <p className="mt-1 break-words text-xl font-bold tabular-nums">{balance === null ? "Saldo niet beschikbaar" : euro.format(balance / 100)}</p>
        </div>
        {canLook && !(first && last) && (
          <form action={moveAccount} className="flex shrink-0">
            <input type="hidden" name="id" value={account.id} />
            <button name="direction" value="up" disabled={first} aria-label={"Zet " + caption + " hoger"} className="grid size-11 place-items-center rounded-xl hover:bg-accent disabled:opacity-30"><ArrowUp size={17} /></button>
            <button name="direction" value="down" disabled={last} aria-label={"Zet " + caption + " lager"} className="grid size-11 place-items-center rounded-xl hover:bg-accent disabled:opacity-30"><ArrowDown size={17} /></button>
          </form>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={"/protected/bank-import" + query} prefetch={false} className={shortcut}><ScanLine aria-hidden="true" size={16} /> Bijwerken met screenshot</Link>
        <Link href={"/protected/transactions" + query} prefetch={false} className={shortcut}><ReceiptText aria-hidden="true" size={16} /> Transacties</Link>
      </div>
      <details className="group border-t">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between pt-2 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
          Rekening bewerken <ChevronDown aria-hidden="true" size={17} className="group-open:rotate-180" />
        </summary>
        <div className="space-y-5 pt-2 text-sm">
          <form action={renameAccount} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={account.id} />
            <label className="min-w-0 flex-auto">Naam
              <input name="name" required maxLength={80} defaultValue={account.name} className={field} />
            </label>
            <button className={save}>Opslaan</button>
          </form>
          <form action={manageAccount} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={account.id} />
            <label className="min-w-0 flex-auto">Saldo in euro
              <input name="balance" inputMode="decimal" required placeholder="Bijv. 125,50" className={field}
                defaultValue={balance === null ? undefined : (balance / 100).toFixed(2).replace(".", ",")} />
            </label>
            <button name="intent" value="balance" className={save}>Opslaan</button>
          </form>
          {lastSavings ? (
            <p className="text-muted-foreground">Dit is je laatste actieve spaarrekening. Je kunt de soort niet wijzigen en ze niet archiveren.</p>
          ) : (
            <form action={changeAccountType} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={account.id} />
              <label className="min-w-0 flex-auto">Soort rekening
                <select key={account.type} name="type" defaultValue={account.type} className={field}>
                  <option value="checking">Zichtrekening</option>
                  <option value="savings">Spaarrekening</option>
                </select>
              </label>
              <button className={save}>Opslaan</button>
            </form>
          )}
          {canLook && (
            <form action={saveAccountLook} className="space-y-3 rounded-2xl border p-3">
              <input type="hidden" name="id" value={account.id} />
              <fieldset className="min-w-0">
                <legend className="mb-1">Kleur</legend>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(labelSwatches) as LabelColor[]).map((key) => (
                    <label key={key} title={labelColors[key].name}>
                      <input type="radio" name="color" value={key} defaultChecked={key === color} aria-label={labelColors[key].name} className="peer sr-only" />
                      <span aria-hidden="true" style={{ backgroundColor: labelSwatches[key] }}
                        className="block size-9 cursor-pointer rounded-full border-4 border-card ring-1 ring-border peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:outline peer-focus-visible:outline-2" />
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-1">Icoon</legend>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(accountIcons) as AccountIconName[]).map((key) => (
                    <label key={key} title={accountIcons[key]}>
                      <input type="radio" name="icon" value={key} defaultChecked={key === account.icon} aria-label={accountIcons[key]} className="peer sr-only" />
                      <span className="block cursor-pointer rounded-xl peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:outline peer-focus-visible:outline-2">
                        <AccountIcon account={{ type: account.type, icon: key, color: account.color }} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="block">Laatste 4 cijfers van je rekeningnummer (optioneel)
                <input name="digits" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} defaultValue={account.digits ?? ""} placeholder="1234" className={field} />
                <span className="mt-1 block text-xs text-muted-foreground">Zo herkent de bankimport deze rekening in je rekeningoverzicht.</span>
              </label>
              <button className={save}>Uiterlijk opslaan</button>
            </form>
          )}
          {!lastSavings && (
            <form action={manageAccount} className="space-y-3 border-t pt-4">
              <input type="hidden" name="id" value={account.id} />
              <label className="flex items-start gap-2">
                <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
                <span>Haal deze rekening en haar saldo uit het overzicht. Eerdere transacties blijven zichtbaar.</span>
              </label>
              <button name="intent" value="archive" className="min-h-11 rounded-xl border px-4 text-destructive">Archiveren</button>
            </form>
          )}
        </div>
      </details>
    </li>
  );
}
