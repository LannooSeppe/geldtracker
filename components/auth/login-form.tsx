"use client";

import { quickEntries } from "@/features/navigation/quick-entries";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isAuthError } from "@supabase/supabase-js";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(quickEntries.find(({ href }) => href === next)?.href ?? "/protected");
    } catch (error: unknown) {
      const code = isAuthError(error) ? error.code : undefined;
      if (code === "invalid_credentials") {
        setError("Je e-mailadres of wachtwoord klopt niet.");
      } else if (code === "email_not_confirmed") {
        setError("Bevestig eerst je e-mailadres via de mail die je ontvangen hebt.");
      } else {
        setError("Inloggen is mislukt. Probeer het straks opnieuw.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="rounded-3xl shadow-lg shadow-rose-950/10">
        <CardHeader>
          <h1 className="text-3xl font-bold tracking-tight">Inloggen</h1>
          <CardDescription>
            Log in om je Geldtracker te openen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin}>
            <div className="flex flex-col gap-6">
              <div className="grid gap-2">
                <Label htmlFor="email">E-mailadres</Label>
                <Input
                  id="email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="jij@voorbeeld.be"
                  className="h-11 rounded-xl"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Label htmlFor="password">Wachtwoord</Label>
                  <Link
                    href="/auth/forgot-password"
                    className="text-sm text-rose-800 underline-offset-4 hover:underline dark:text-rose-200"
                  >
                    Wachtwoord vergeten?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  className="h-11 rounded-xl"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950 dark:text-rose-100">{error}</p>}
              <Button type="submit" className="h-11 w-full rounded-xl bg-rose-700 font-semibold text-white hover:bg-rose-800 dark:bg-rose-300 dark:text-rose-950 dark:hover:bg-rose-200" disabled={isLoading}>
                {isLoading ? "Bezig met inloggen…" : "Inloggen"}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-4 text-center text-sm">
              Nog geen account?{" "}
              <Link
                href="/auth/sign-up"
                className="underline underline-offset-4"
              >
                Account maken
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
