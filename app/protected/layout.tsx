import { ReceiptTray } from "@/features/receipts/receipt-tray";
import { Device } from "@/features/privacy/device";
import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLink } from "@/components/brand-link";
import { LoaderCircle } from "lucide-react";

import { Suspense } from "react";
import { TrackerNavigation } from "@/features/navigation/tracker-navigation";
import { SuccessToast } from "@/features/navigation/success-toast";
import { getCurrentProfile } from "@/features/profile/profile-data";
import { ProfileThemeStyle } from "@/features/profile/profile-theme-style";
import { ReturnNavigation } from "@/features/navigation/return-navigation";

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
    <div id="geldtracker-shell" className="flex min-h-screen flex-col bg-background pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-56">
      <ProfileThemeStyle hue={profile.accentHue} />
      <header className="gt-top">
        <div className="mx-auto flex max-w-6xl lg:justify-end items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
          <div className="lg:hidden"><BrandLink href="/protected" /></div>
          <Suspense fallback={null}><TrackerNavigation /></Suspense>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Device id={user.id} />
            <ThemeSwitcher />
            <LogoutButton />
          </div>
        </div>
      </header>

      <ReceiptTray key={user.id}>{children}</ReceiptTray>
      <Suspense fallback={null}><SuccessToast /></Suspense>
    </div>
  );
}
