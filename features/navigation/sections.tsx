import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

type Row = readonly [string, string, LucideIcon, string?];
export function Directory({
  rows,
  label,
}: {
  rows: readonly Row[];
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="divide-y rounded-3xl border bg-card px-3 sm:px-5"
    >
      {rows.map(([name, href, Icon, detail]) => (
        <Link
          className="group flex min-h-16 items-center gap-3 py-3 hover:text-primary sm:gap-4"
          href={href}
          prefetch={false}
          key={href}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <Icon size={19} aria-hidden />
          </span>
          <span className="min-w-0 flex-1 text-sm font-semibold sm:text-base">
            {name}
            {detail && (
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground sm:text-sm">
                {detail}
              </span>
            )}
          </span>
          <ChevronRight
            className="shrink-0 text-muted-foreground group-hover:text-primary"
            size={17}
            aria-hidden
          />
        </Link>
      ))}
    </nav>
  );
}
