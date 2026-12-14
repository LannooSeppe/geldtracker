import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLink } from "@/components/brand-link";
import { Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { MobileQuickMenu } from "./mobile-quick-menu";
import { SuccessToast } from "./success-toast";
import { ProfileThemeStyle } from "./profile/profile-theme-style";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div id="geldtracker-shell" className="flex min-h-screen flex-col bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
      <Suspense fallback={null}><ProfileThemeStyle /></Suspense>
      <header className="border-b bg-card">
        <nav className="mx-auto flex max-w-[100rem] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6">
          <BrandLink href="/protected" />
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              href="/protected/quick"
              aria-label="Snel boeken"
              title="Snel boeken"
              className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-rose-700 font-medium text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200 sm:grid"
            >
              <Plus aria-hidden="true" className="h-5 w-5" />
            </Link>
            <ThemeSwitcher />
            <Link href="/protected/profile" aria-label="Mijn profiel" title="Mijn profiel"
              className="grid size-11 shrink-0 place-items-center rounded-xl border hover:bg-accent">
              <UserRound aria-hidden="true" size={19} />
            </Link>
            <LogoutButton />
          </div>
        </nav>
      </header>

      {children}
      <Suspense fallback={null}><MobileQuickMenu /></Suspense>
      <Suspense fallback={null}><SuccessToast /></Suspense>
    </div>
  );
}
