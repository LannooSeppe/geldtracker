"use client";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  CreditCard,
  House,
  Plus,
  ReceiptText,
  CalendarRange,
  UserRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { quickEntries } from "@/lib/quick-entries";
import { BrandLink } from "@/components/brand-link";
import { isCalendarMonth } from "./monthly-calendar";

const icons = {
  quick: ArrowUpRight,
  income: ArrowDownLeft,
  transfer: ArrowLeftRight,
  receipt: ReceiptText,
};
const entries = [
  ...quickEntries.map((entry) => ({ ...entry, icon: icons[entry.key] })),
  { href: "/protected/bank-import", label: "Bankimport", icon: CreditCard },
];
const sections = [
  ["Home", "/protected", House],
  ["Inzichten", "/protected/month", ChartNoAxesCombined],
  ["Planning", "/protected/planning", CalendarRange],
  ["Profiel", "/protected/profile", UserRound],
] as const;
export function TrackerNavigation() {
  const path = usePathname(),
    params = useSearchParams(),
    router = useRouter();
  const tab = params.get("tab") || "";
  const active =
    path === "/protected/insights"
      ? ["delen", "potjes"].includes(tab)
        ? 2
        : ["regels", "herstel"].includes(tab)
          ? 3
          : 1
      : path.startsWith("/protected/month")
        ? 1
        : /^\/protected\/(planning|budgets|recurring-expenses)/.test(path)
          ? 2
          : /^\/protected\/(profile|categories|accounts)/.test(path)
            ? 3
            : /^\/protected\/(quick|bank-import)/.test(path)
              ? 4
              : 0;
  const selection = new URLSearchParams();
  for (const key of ["month", "compare"]) {
    const v = params.get(key);
    if (isCalendarMonth(v)) selection.set(key, v);
  }
  function item(i: number) {
    const [name, url, Icon] = sections[i];
    const href = i === 1 && selection.size ? url + "?" + selection : url;
    return (
      <Link
        href={href}
        prefetch={false}
        onPointerEnter={() => router.prefetch(href)}
        onFocus={() => router.prefetch(href)}
        aria-current={active === i ? "page" : undefined}
        className="tracker-item flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl font-medium text-muted-foreground hover:bg-accent hover:text-primary lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm"
      >
        <Icon size={20} aria-hidden />
        {name}
      </Link>
    );
  }
  return (
    <nav
      aria-label="Hoofdnavigatie"
      className="tracker-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center lg:inset-y-0 lg:right-auto lg:flex lg:w-56 lg:flex-col lg:items-stretch lg:gap-1.5 lg:border-r lg:bg-card lg:px-4 lg:py-6"
    >
      <div className="mb-9 hidden pl-3 lg:block">
        <BrandLink href="/protected" />
      </div>
      {item(0)}
      {item(1)}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Snel boeken"
            aria-current={active === 4 ? "page" : undefined}
            className="tracker-book flex flex-col items-center justify-center gap-2 rounded-2xl font-semibold focus-visible:ring-2 focus-visible:ring-ring lg:order-last lg:mt-6 lg:h-12 lg:flex-row lg:bg-primary lg:text-primary-foreground lg:hover:opacity-90"
          >
            <span className="tracker-plus grid place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus
                className="size-7 lg:size-5"
                strokeWidth={2.5}
                aria-hidden
              />
            </span>
            <span className="text-[11px] lg:text-sm">Boeken</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          sideOffset={10}
          className="gt-sheet max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-52 overflow-y-auto rounded-2xl p-1.5"
        >
          {entries.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link
                href={href}
                prefetch={false}
                className="min-h-11 gap-3 rounded-xl px-3"
              >
                <Icon aria-hidden size={17} className="text-primary" />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {item(2)}
      {item(3)}
    </nav>
  );
}
