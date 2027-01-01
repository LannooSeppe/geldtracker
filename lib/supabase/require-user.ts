import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./server";

// getClaims checks the signature of the session locally, so a page does not have to wait
// for the Supabase auth server. Row level security still guards every query.
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) redirect("/auth/login");

  return { supabase, user: { id: claims.sub, email: claims.email } };
});
