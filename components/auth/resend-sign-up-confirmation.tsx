"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authEmailUrl } from "@/lib/auth-email-origin";
import { createClient } from "@/lib/supabase/client";

export function ResendSignUpConfirmation() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<"sent" | "failed" | null>(null);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setResult(null);
    try {
      const { error } = await createClient().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: authEmailUrl("/auth/confirm") },
      });
      setResult(error ? "failed" : "sent");
    } catch {
      setResult("failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="mt-4 border-t pt-3">
      <summary className="cursor-pointer text-sm font-medium underline underline-offset-4">Nieuwe bevestigingsmail aanvragen</summary>
      <form className="mt-3 space-y-3" onSubmit={resend}>
        <label className="block space-y-1 text-sm">
          E-mailadres
          <Input name="email" type="email" autoComplete="email" required />
        </label>
        <Button type="submit" disabled={pending}>{pending ? "Versturen…" : "Stuur opnieuw"}</Button>
        {result === "sent" && <p role="status" className="text-sm">Kijk in je inbox voor de nieuwe link.</p>}
        {result === "failed" && <p role="alert" className="text-sm text-destructive">De mail kon niet worden verstuurd. Probeer straks opnieuw.</p>}
      </form>
    </details>
  );
}
