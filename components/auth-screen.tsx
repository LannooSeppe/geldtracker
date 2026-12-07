import type { ReactNode } from "react";
import { BackLink } from "./back-link";
import { BrandLink } from "./brand-link";
import { DashboardPreview } from "./dashboard-preview";
import { ThemeSwitcher } from "./theme-switcher";

export function AuthScreen({
  children,
  backToHome = false,
  showPreview = false,
}: {
  children: ReactNode;
  backToHome?: boolean;
  showPreview?: boolean;
}) {
  return (
    <div className="min-h-svh bg-gradient-to-br from-teal-50 via-slate-50 to-indigo-100 dark:from-teal-950 dark:via-slate-950 dark:to-indigo-950">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <BrandLink />
        <ThemeSwitcher />
      </header>
      <main className={showPreview
        ? "mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-5 sm:px-6 sm:pt-10 md:grid-cols-2 md:gap-10 lg:px-12 lg:pt-16"
        : "mx-auto max-w-md px-4 pb-10 pt-5 sm:px-6 sm:pt-12"}
      >
        {showPreview && (
          <aside className="hidden min-w-0 space-y-5 md:block">
            <p className="max-w-[15ch] text-3xl font-bold tracking-tight lg:text-4xl">Je geld in één oogopslag</p>
            <DashboardPreview />
          </aside>
        )}
        <div className="mx-auto w-full max-w-md space-y-3">
          <BackLink href={backToHome ? "/" : "/auth/login"} label={backToHome ? "Terug naar startpagina" : "Terug naar inloggen"} />
          {children}
        </div>
      </main>
    </div>
  );
}
