import { accountCaption } from "@/features/accounts/account-caption";
import { Pencil, Plus } from "lucide-react";
import { AccountForm } from "@/features/accounts/account-form";
import { Suspense } from "react";
import { PageLoader } from "@/components/page-loader";
import { deleteArchivedAccount, manageAccount, renameAccount } from "@/features/accounts/actions";
import { requireUser } from "@/lib/supabase/require-user";
import { PageHeading } from "@/components/page-heading";

type Props = { searchParams: Promise<{ status?: string }> };

export default function AccountsPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4 sm:p-5">
      <PageHeading title="Rekeningen beheren" backHref="/protected" backLabel="Terug naar overzicht" />
      <Suspense fallback={<PageLoader label="Rekeningen laden" />}><Accounts {...props} /></Suspense>
    </main>
  );
}

async function Accounts({ searchParams }: Props) {
  const [{ status }, { supabase, user }] = await Promise.all([searchParams, requireUser()]);
  const { data: accounts, error } = await supabase.from("accounts")
    .select("id, name, type, archived_at").eq("user_id", user.id).order("created_at");
  if (error || !accounts) return <p role="alert">Je rekeningen konden niet worden geladen.</p>;

  const active = accounts.filter((account) => !account.archived_at);
  const archived = accounts.filter((account) => account.archived_at);
  const savingsCount = active.filter((account) => account.type === "savings").length;
  return (
    <>
      <details className="animated-disclosure rounded-2xl border bg-card"
        open={!active.some((account) => account.type === "checking") || ["invalid", "failed", "account-duplicate"].includes(status ?? "")}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl bg-primary px-4 font-medium text-primary-foreground [&::-webkit-details-marker]:hidden">
          <Plus aria-hidden="true" size={18} /> Rekening toevoegen
        </summary>
        <AccountForm management status={status} />
      </details>
      {status === "account-name-invalid" && <p role="alert">Kies een rekeningnaam van 1 tot 80 tekens.</p>}
      {status === "account-name-taken" && <p role="alert">Deze naam is al in gebruik. Kies een andere naam.</p>}
      {status === "account-change-invalid" && <p role="alert">Vul een geldig saldo in of bevestig het archiveren.</p>}
      {status === "account-change-failed" && <p role="alert">De rekening kon niet worden aangepast.</p>}
      {status === "account-delete-unconfirmed" && <p role="alert">Bevestig dat je de rekening definitief wilt verwijderen.</p>}
      {status === "account-delete-has-history" && <p role="alert">Deze rekening blijft in het archief omdat er nog boekingen of gekoppelde gegevens zijn.</p>}
      {status === "account-last-savings" && <p role="alert">Er moet minstens één spaarrekening actief blijven.</p>}
      <ul className="space-y-3">
        {active.map((account) => (
          <li key={account.id} className="min-w-0 space-y-2 rounded-2xl border bg-card p-4">
            <h2 className="break-words font-semibold">
              {accountCaption(account, active)}
            </h2>
            <p className="text-sm text-muted-foreground">{account.type === "savings" ? "Spaarrekening" : "Zichtrekening"}</p>
            <details className="animated-disclosure">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
                <Pencil aria-hidden="true" size={16} /> Naam wijzigen
              </summary>
              <form action={renameAccount} className="flex flex-wrap items-end gap-2 border-t pt-3">
                <input type="hidden" name="id" value={account.id} />
                <label className="min-w-0 flex-auto text-sm">
                  Rekeningnaam
                  <input name="name" required maxLength={80} defaultValue={account.name}
                    className="mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3" />
                </label>
                <button className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Naam opslaan</button>
              </form>
            </details>
            <details>
              <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">Saldo corrigeren</summary>
              <form action={manageAccount} className="space-y-3 border-t pt-3">
                <input type="hidden" name="id" value={account.id} />
                <label className="block text-sm">
                  Nieuw totaal op deze rekening in euro
                  <input name="balance" inputMode="decimal" placeholder="Bijv. 125,50" required
                    className="mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3" />
                </label>
                <button name="intent" value="balance" className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Saldo opslaan</button>
              </form>
            </details>
            {account.type === "savings" && savingsCount === 1 ? (
              <p className="text-sm text-muted-foreground">Dit is je laatste actieve spaarrekening.</p>
            ) : (
              <details>
                <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">Rekening archiveren</summary>
                <form action={manageAccount} className="space-y-3 border-t pt-3">
                  <input type="hidden" name="id" value={account.id} />
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
                    <span>Haal deze rekening en haar saldo uit het overzicht. Eerdere transacties blijven zichtbaar.</span>
                  </label>
                  <button name="intent" value="archive" className="min-h-11 rounded-lg border px-4 text-sm text-destructive">Archiveren</button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
      {archived.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Gearchiveerde rekeningen</h2>
          <ul className="divide-y rounded-2xl border bg-card px-4">
            {archived.map((account) => (
              <li key={account.id} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words">{account.name}</span>
                  <form action={manageAccount}>
                    <input type="hidden" name="id" value={account.id} />
                    <button name="intent" value="restore" className="min-h-11 px-2 text-sm underline">Terugzetten</button>
                  </form>
                </div>
                <details>
                  <summary className="min-h-11 cursor-pointer py-2.5 text-sm text-destructive">Definitief verwijderen</summary>
                  <form action={deleteArchivedAccount} className="space-y-3 border-t py-3">
                    <input type="hidden" name="id" value={account.id} />
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
                      <span>Verwijder {account.name} definitief. Het eventuele beginsaldo verdwijnt ook. Alleen rekeningen zonder boekingen kunnen worden verwijderd.</span>
                    </label>
                    <button type="submit" className="min-h-11 rounded-lg border px-4 text-sm text-destructive">Rekening verwijderen</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
