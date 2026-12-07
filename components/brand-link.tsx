import { Wallet } from "lucide-react";
import Link from "next/link";

export function BrandLink({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-bold tracking-tight">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-700 text-white dark:bg-rose-300 dark:text-rose-950">
        <Wallet aria-hidden="true" className="h-5 w-5" />
      </span>
      Geldtracker
    </Link>
  );
}
