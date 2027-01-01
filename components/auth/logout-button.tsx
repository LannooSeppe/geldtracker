"use client";

import { loadAuth } from "@/lib/supabase/load-auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { useState } from "react";

export function LogoutButton() {
  const [pending, setPending] = useState(false);

  const logout = async () => {
    setPending(true);
    try {
      const { error } = await (await loadAuth()).signOut();
      if (error) throw error;
      // A full page load also clears the amounts that are still in memory.
      window.location.replace("/auth/login");
    } catch {
      setPending(false);
      window.alert("Uitloggen is mislukt. Controleer je verbinding en probeer opnieuw.");
    }
  };

  return (
    <Button onClick={logout} disabled={pending} variant="outline" aria-label="Uitloggen" title="Uitloggen" className="h-11 w-11 px-0 sm:w-auto sm:gap-2 sm:px-3">
      <LogOut aria-hidden="true" className="h-4 w-4" />
      <span className="hidden sm:inline">Uitloggen</span>
    </Button>
  );
}
