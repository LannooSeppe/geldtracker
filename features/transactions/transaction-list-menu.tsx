"use client";

import Link from "next/link";
import { Download, Ellipsis, Tags } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function TransactionListMenu({ exportHref }: { exportHref?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Meer acties voor transacties" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border hover:bg-accent">
          <Ellipsis aria-hidden="true" className="h-5 w-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/protected/categories" prefetch={false}>
            <Tags aria-hidden="true" className="mr-2 h-4 w-4" /> Labels beheren
          </Link>
        </DropdownMenuItem>
        {exportHref && (
          <DropdownMenuItem asChild>
            <a href={exportHref} download>
              <Download aria-hidden="true" className="mr-2 h-4 w-4" /> CSV downloaden
            </a>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
