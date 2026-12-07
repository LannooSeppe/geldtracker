"use client";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  const logout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  return (
    <Button onClick={logout} variant="outline" aria-label="Uitloggen" title="Uitloggen" className="h-11 w-11 px-0 sm:w-auto sm:gap-2 sm:px-3">
      <LogOut aria-hidden="true" className="h-4 w-4" />
      <span className="hidden sm:inline">Uitloggen</span>
    </Button>
  );
}
