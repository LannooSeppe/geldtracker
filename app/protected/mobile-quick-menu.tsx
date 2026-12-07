"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus, ReceiptText } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const entries = [
  { href: "/protected/quick", label: "Uitgave", icon: ArrowUpRight },
  { href: "/protected/quick?entry=income", label: "Inkomst", icon: ArrowDownLeft },
  { href: "/protected/quick?entry=transfer", label: "Overschrijving", icon: ArrowLeftRight },
  { href: "/protected/quick?entry=receipt", label: "Bon scannen", icon: ReceiptText },
];

export function MobileQuickMenu() {
  const pathname = usePathname();
  if (pathname === "/protected/quick") return null;

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 sm:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Snel boeken" className="grid h-14 w-14 place-items-center rounded-full bg-rose-700 text-white shadow-lg hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200">
            <Plus aria-hidden="true" className="h-6 w-6" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" sideOffset={8} className="min-w-44 sm:hidden">
          {entries.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href} prefetch={false} className="min-h-11 gap-2">
                <Icon aria-hidden="true" className="h-4 w-4" /> {label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
