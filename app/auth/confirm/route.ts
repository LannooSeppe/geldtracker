import { createClient } from "@/lib/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const allowedDestinations = ["/protected", "/protected/profile", "/auth/update-password"];
  const requested = searchParams.get("next");
  const fallback = type === "recovery" ? "/auth/update-password" : type === "email_change" ? "/protected/profile" : "/protected";
  const next = requested && allowedDestinations.includes(requested) ? requested : fallback;

  if (token_hash && type && ["email", "signup", "recovery", "email_change", "invite", "magiclink"].includes(type)) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });
    if (!error) redirect(next);
  } else if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) redirect(next);
  }

  redirect("/auth/error?error=invalid-confirmation");
}
