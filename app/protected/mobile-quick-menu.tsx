"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, ChartPie, CreditCard,
  Ellipsis, House, List, Plus, ReceiptText, Repeat, Tags, Target, WalletCards } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { quickEntries } from "@/lib/quick-entries";

const icons = { quick: ArrowUpRight, income: ArrowDownLeft, transfer: ArrowLeftRight, receipt: ReceiptText };
const entries = quickEntries.map((entry) => ({ ...entry, icon: icons[entry.key] }));

const more = [
  { href: "#spending-chart-heading", label: "Uitgaven per label", icon: ChartPie },
  { href: "#terugbetalingen", label: "Terugbetalingen", icon: WalletCards },
  { href: "/protected/recurring-expenses", label: "Vaste kosten", icon: Repeat },
  { href: "/protected/budgets", label: "Budgetten", icon: Target },
  { href: "/protected/accounts", label: "Rekeningen", icon: CreditCard },
  { href: "/protected/categories", label: "Labels", icon: Tags },
];

const item = "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring lg:flex-row lg:gap-2 lg:px-3 lg:text-sm";

export function TrackerNavigation() {
  const dashboard = usePathname() === "/protected";
  function destination(href: string) {
    return !dashboard && href.startsWith("#") ? "/protected" + href : href;
  }

  return (
    <nav aria-label="Hoofdnavigatie"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card px-1 pb-[calc(.375rem+env(safe-area-inset-bottom))] pt-1.5 lg:static lg:flex lg:items-center lg:gap-1 lg:border-0 lg:p-0">
      <Link href={destination("#overzicht")} prefetch={false} className={item}>
        <House size={19} aria-hidden="true" /> Overzicht
      </Link>
      <Link href={destination("#recente-transacties")} prefetch={false} className={item}>
        <List size={19} aria-hidden="true" /> Transacties
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Snel boeken"
            className="mx-auto flex h-12 w-12 items-center justify-center gap-2 rounded-2xl bg-primary font-semibold text-primary-foreground hover:opacity-90 lg:order-last lg:ml-3 lg:h-11 lg:w-auto lg:rounded-xl lg:px-4 lg:text-sm">
            <Plus size={21} aria-hidden="true" /><span className="hidden lg:inline">Snel boeken</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent sideOffset={10} className="min-w-48">
          {entries.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href} prefetch={false} className="min-h-11 gap-2">
                <Icon aria-hidden="true" size={17} /> {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Link href={destination("#maandoverzicht")} prefetch={false} className={item}>
        <CalendarDays size={19} aria-hidden="true" /> Maand
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={item}><Ellipsis size={19} aria-hidden="true" /> Meer</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className="min-w-52">
          {more.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={destination(href)} prefetch={false} className="min-h-11 gap-2">
                <Icon aria-hidden="true" size={17} /> {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
