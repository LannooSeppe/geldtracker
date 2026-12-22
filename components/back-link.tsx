"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, label }: { href: string; label: string }) {
  const inTracker = href.startsWith("/protected");
  const description = inTracker ? "Terug" : label;
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        if (inTracker && history.state?.trackerReturn === location.pathname) {
          event.preventDefault();
          history.back();
        }
      }}
      title={description}
      aria-label={description}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border bg-card text-rose-800 shadow-sm hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-600 dark:text-rose-200 dark:hover:bg-rose-950"
    >
      <ArrowLeft aria-hidden="true" className="h-5 w-5" />
    </Link>
  );
}
