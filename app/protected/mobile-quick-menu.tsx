"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, ChartPie, CreditCard,
  Ellipsis, House, List, Plus, ReceiptText, Repeat, Tags, Target, WalletCards } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { quickEntries } from "@/lib/quick-entries";
import { isCalendarMonth } from "./monthly-calendar";

const icons = { quick: ArrowUpRight, income: ArrowDownLeft, transfer: ArrowLeftRight, receipt: ReceiptText };
const entries = [...quickEntries.map((entry) => ({ ...entry, icon: icons[entry.key] })),
  { href: "/protected/bank-import", label: "Banktransacties importeren", icon: CreditCard }];
const item = "tracker-item flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-muted-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring lg:flex-row lg:gap-2 lg:px-3 lg:text-sm lg:hover:bg-accent";

export function TrackerNavigation() {
  const router=useRouter();
  function warm(href:string){
    return {prefetch:false,onPointerEnter:()=>router.prefetch(href),onFocus:()=>router.prefetch(href)};
  }
  const path = usePathname();
  const params = useSearchParams();
  const month = params.get("month");
  const compare = params.get("compare");
  const selection = new URLSearchParams();
  if (isCalendarMonth(month)) selection.set("month", month);
  if (isCalendarMonth(compare)) selection.set("compare", compare);
  const monthHref = "/protected/month" + (selection.size ? "?" + selection : "");
  const more = [
    { href: "/protected/insights", label: "Inzichten", icon: ChartPie },
    { href: "/protected/insights?tab=herstel", label: "Prullenbak en imports", icon: Repeat },
    { href: monthHref + "#spending-chart-heading", label: "Uitgaven per label", icon: ChartPie },
    { href: "/protected#terugbetalingen", label: "Terugbetalingen", icon: WalletCards },
    { href: "/protected/recurring-expenses", label: "Vaste kosten", icon: Repeat },
    { href: "/protected/budgets" + (isCalendarMonth(month) ? "?month=" + month : ""), label: "Budgetten", icon: Target },
    { href: "/protected/accounts", label: "Rekeningen", icon: CreditCard },
    { href: "/protected/categories", label: "Labels", icon: Tags },
  ];
  const transactions = path === "/protected/transactions" || path.startsWith("/protected/transactions/")
    || path.startsWith("/protected/transfers/");
  const extra = more.some(({ href }) => !href.includes("#") && href.split("?")[0] === path);

  return (
    <nav aria-label="Hoofdnavigatie"
      className="tracker-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center lg:static lg:flex lg:gap-1">
      <Link href="/protected" prefetch={false} aria-current={path === "/protected" ? "page" : undefined} className={item}>
        <House size={20} aria-hidden /> Overzicht
      </Link>
      <Link href="/protected/transactions" {...warm("/protected/transactions")} aria-current={transactions ? "page" : undefined} className={item}>
        <List size={20} aria-hidden /> Transacties
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Snel boeken" aria-current={(path === "/protected/quick" || path === "/protected/bank-import") ? "page" : undefined}
            className="tracker-book mx-auto flex flex-col items-center justify-center gap-2 rounded-2xl font-semibold focus-visible:ring-2 focus-visible:ring-ring lg:order-last lg:ml-3 lg:h-11 lg:flex-row lg:rounded-xl lg:bg-primary lg:px-4 lg:text-sm lg:text-primary-foreground lg:hover:opacity-90">
            <span className="tracker-plus grid place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus className="size-7 lg:size-5" strokeWidth={2.5} aria-hidden />
            </span>
            <span className="text-[11px] text-primary lg:text-sm lg:text-primary-foreground"><span className="hidden lg:inline">Snel boeken</span><span className="lg:hidden">Boeken</span></span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent sideOffset={12} className="gt-sheet max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto min-w-52 rounded-2xl p-1.5">
          {entries.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href} prefetch={false} className="min-h-11 gap-3 rounded-xl px-3">
                <Icon aria-hidden size={17} className="text-primary" /> {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Link href={monthHref} {...warm(monthHref)} aria-current={path === "/protected/month" ? "page" : undefined} className={item}>
        <CalendarDays size={20} aria-hidden /> Maand
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={item} aria-current={extra ? "page" : undefined}><Ellipsis size={20} aria-hidden /> Meer</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={10} className="gt-sheet max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto min-w-52 rounded-2xl p-1.5">
          <DropdownMenuItem asChild><a href="/offline.html" className="min-h-11 gap-3 rounded-xl px-3"><ReceiptText size={17} className="text-primary"/>Offline boeken</a></DropdownMenuItem>
          {more.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href} prefetch={false} className="min-h-11 gap-3 rounded-xl px-3">
                <Icon aria-hidden size={17} className="text-primary" /> {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
