// Supabase is only needed after a tap on a sign-out button, so keep it out of the first page load.
export async function loadAuth() {
  const { createClient } = await import("@/lib/supabase/client");
  return createClient().auth;
}
