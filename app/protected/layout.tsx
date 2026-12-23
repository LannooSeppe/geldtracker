import { ReceiptTray } from "./receipt-tray";
import { Device } from "./device";
import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLink } from "@/components/brand-link";
import { LoaderCircle, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { TrackerNavigation } from "./mobile-quick-menu";
import { SuccessToast } from "./success-toast";
import { getCurrentProfile } from "./profile/profile-data";
import { ProfileThemeStyle } from "./profile/profile-theme-style";
import { ReturnNavigation } from "./return-navigation";

type Props = { children: React.ReactNode };

export default function ProtectedLayout({ children }: Props) {
  return (
    <Suspense fallback={
      <div role="status" className="grid min-h-screen place-items-center bg-neutral-50 text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
        <LoaderCircle aria-hidden="true" className="size-7 motion-safe:animate-spin" />
        <span className="sr-only">Geldtracker laden</span>
      </div>
    }>
      <Suspense fallback={null}><ReturnNavigation /></Suspense>
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}

async function ProtectedShell({ children }: Props) {
  const { profile, user } = await getCurrentProfile();

  return (
    <div id="geldtracker-shell" className="flex min-h-screen flex-col bg-background pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-0">
      <ProfileThemeStyle hue={profile.accentHue} />
      <header className="border-b bg-card lg:sticky lg:top-0 lg:z-40">
        <div className="mx-auto flex max-w-[92rem] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
          <BrandLink href="/protected" />
          <Suspense fallback={null}><TrackerNavigation /></Suspense>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Device id={user.id} />
            <ThemeSwitcher />
            <Link href="/protected/profile" aria-label="Mijn profiel" title="Mijn profiel"
              className="grid size-11 shrink-0 place-items-center rounded-xl border hover:bg-accent">
              <UserRound aria-hidden="true" size={19} />
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <ReceiptTray key={user.id}>{children}</ReceiptTray>
      <Suspense fallback={null}><SuccessToast /></Suspense>
    </div>
  );
}
