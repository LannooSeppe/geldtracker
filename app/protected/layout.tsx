import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import Link from "next/link";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/protected" className="font-semibold">
            Geldtracker
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/protected/quick" className="rounded border px-3 py-2 text-sm font-medium">
              Nieuw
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