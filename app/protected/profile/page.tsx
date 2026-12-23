import { Preferences } from "../device";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { PageHeading } from "../page-heading";
import { PageLoader } from "../page-loader";
import { requestEmailChange, saveProfile } from "./actions";
import { AvatarEditor } from "./avatar-editor";
import { ProfileAppearanceFields } from "./profile-appearance-fields";
import { getCurrentProfile } from "./profile-data";
import { avatarBucket, avatarPath, coverBackground } from "./profile-options";

type Props = { searchParams: Promise<{ status?: string }> };

const field = "mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 py-2 text-base";
const button = "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90";
const card = "space-y-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6";

const successMessages: Record<string, string> = {
  "profile-saved": "Profiel opgeslagen.",
  "avatar-saved": "Profielfoto opgeslagen.",
  "avatar-removed": "Profielfoto verwijderd.",
  "email-requested": "Check je mailbox om de wijziging van je e-mailadres te bevestigen.",
};

const errorMessages: Record<string, string> = {
  "profile-invalid": "Controleer je naam en je gekozen weergave.",
  "profile-failed": "Je profiel kon niet worden opgeslagen.",
  "avatar-invalid": "Kies een geldige profielfoto.",
  "avatar-failed": "Je profielfoto kon niet worden aangepast.",
  "email-invalid": "Vul een ander geldig e-mailadres in.",
  "email-failed": "De wijziging van je e-mailadres kon niet worden aangevraagd.",
};

export default function ProfilePage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:space-y-6 sm:p-6">
      <PageHeading title="Mijn profiel" backHref="/protected" backLabel="Terug naar overzicht" />
      <Suspense fallback={<PageLoader label="Profiel laden" />}>
        <ProfileEditor {...props} />
      </Suspense>
    </main>
  );
}

async function ProfileEditor({ searchParams }: Props) {
  const [{ status }, { profile, supabase, user, profileUnavailable }] = await Promise.all([searchParams, getCurrentProfile()]);
  const { data: avatar } = await supabase.storage.from(avatarBucket).createSignedUrl(avatarPath(user.id), 300);
  const names = [profile.firstName, profile.lastName].filter(Boolean);
  const initials = names.map((name) => Array.from(name)[0]).join("").toLocaleUpperCase("nl-BE")
    || user.email?.slice(0, 1).toLocaleUpperCase("nl-BE") || "GT";
  const success = status && Object.hasOwn(successMessages, status) ? successMessages[status] : null;
  const error = status && Object.hasOwn(errorMessages, status) ? errorMessages[status] : null;

  return (
    <>
      {success && <p role="status" className="rounded-xl border bg-card p-3 text-sm">{success}</p>}
      {error && <p role="alert" className="rounded-xl border bg-card p-3 text-sm text-destructive">{error}</p>}
      <section aria-labelledby="profile-identity" className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div aria-hidden="true" className="h-24 sm:h-32"
          style={{ background: coverBackground(profile.cover, profile.accentHue) }} />
        <div className="px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="relative -mt-7">
            <AvatarEditor key={avatar?.signedUrl ?? status} avatarUrl={avatar?.signedUrl} initials={initials} />
          </div>
          <h2 id="profile-identity" className="mt-3 break-words text-xl font-bold tracking-tight">
            {names.join(" ") || "Mijn account"}
          </h2>
          {user.email && <p className="break-all text-sm text-muted-foreground">{user.email}</p>}
        </div>
      </section>

      <section aria-labelledby="profile-details" className={card}>
        <h2 id="profile-details" className="text-lg font-semibold">Profiel bewerken</h2>
        {profileUnavailable ? (
          <p role="alert" className="text-sm text-destructive">Je profielgegevens konden niet worden geladen.</p>
        ) : (
          <form action={saveProfile} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-medium">Voornaam
                <input name="firstName" defaultValue={profile.firstName} maxLength={60} autoComplete="given-name" className={field} />
              </label>
              <label className="min-w-0 text-sm font-medium">Achternaam
                <input name="lastName" defaultValue={profile.lastName} maxLength={60} autoComplete="family-name" className={field} />
              </label>
            </div>
            <ProfileAppearanceFields key={`${profile.accentHue}-${profile.cover}`}
              initialHue={profile.accentHue} initialCover={profile.cover} />
            <button type="submit" className={button}>Profiel opslaan</button>
          </form>
        )}
        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <span className="text-sm font-medium">Licht, donker of systeem</span>
          <ThemeSwitcher />
        </div>
      </section>

      <Preferences id={user.id} />
      <section aria-labelledby="profile-security" className={card}>
        <h2 id="profile-security" className="text-lg font-semibold">Account</h2>
        <details className="rounded-xl border px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">E-mailadres wijzigen</summary>
          <form action={requestEmailChange} className="space-y-3 pb-3">
            <label className="block text-sm">Nieuw e-mailadres
              <input name="email" type="email" maxLength={254} required autoComplete="email" className={field} />
            </label>
            <button className={button} type="submit">Stuur bevestigingsmail</button>
          </form>
        </details>
        <Link href="/auth/update-password" className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-accent">
          <KeyRound aria-hidden="true" size={16} /> Wachtwoord wijzigen
        </Link>
      </section>
    </>
  );
}
