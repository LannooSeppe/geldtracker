import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BrandLink } from "@/components/brand-link";
import { Plus } from "lucide-react";
import Link from "next/link";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b bg-card">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandLink href="/protected" />
          <div className="flex items-center gap-2">
            <Link
              href="/protected/quick"
              aria-label="Snel boeken"
              title="Snel boeken"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-700 font-medium text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200"
            >
              <Plus aria-hidden="true" className="h-5 w-5" />
            </Link>
            <ThemeSwitcher />
            <LogoutButton />
          </div>
        </nav>
      </header>

      {children}
    </div>
  );
}
