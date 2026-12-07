import { BrandLink } from "@/components/brand-link";
import { DashboardPreview } from "@/components/dashboard-preview";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

export default function Home() {
  return (
    <div className="min-h-svh bg-slate-50 dark:bg-slate-950">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <BrandLink />
        <ThemeSwitcher />
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-8 pt-2 sm:px-6 sm:pb-12 lg:px-8">
        <section className="grid items-center gap-8 rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-50 via-emerald-50 to-indigo-100 px-5 py-9 dark:border-teal-900/80 dark:from-teal-950 dark:via-slate-950 dark:to-indigo-950 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-12 lg:px-14 lg:py-20">
          <div className="min-w-0 space-y-5">
            <h1 className="max-w-[13ch] text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Je geld in één oogopslag
            </h1>
            <p className="max-w-md leading-relaxed text-slate-700 dark:text-slate-300 sm:text-lg">
              Volg je rekeningen, boek je uitgaven en zie hoeveel je nog kunt sparen.
            </p>
            <Suspense fallback={<HomeActions />}>
              <SessionActions />
            </Suspense>
          </div>
          <DashboardPreview />
        </section>
      </main>
    </div>
  );
}

async function SessionActions() {
  if (!hasEnvVars) return <HomeActions />;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <HomeActions signedIn={Boolean(data?.claims)} />;
}

function HomeActions({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href={signedIn ? "/protected" : "/auth/login"}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200"
      >
        {signedIn ? "Naar mijn dashboard" : "Inloggen"}
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
      {!signedIn && (
        <Link href="/auth/sign-up" className="inline-flex min-h-11 items-center rounded-xl border border-teal-200 bg-card px-4 py-2.5 font-medium text-teal-800 hover:bg-teal-50 dark:border-teal-900 dark:text-teal-200 dark:hover:bg-teal-950">
          Account maken
        </Link>
      )}
    </div>
  );
}
