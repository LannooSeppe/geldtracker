"use server";

import { z } from "zod";
import { requireUser } from "@/lib/supabase/require-user";

const device = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  p256dh: z.string().regex(/^[A-Za-z0-9_-]{20,200}$/),
  auth: z.string().regex(/^[A-Za-z0-9_-]{10,100}$/),
  budgets: z.boolean(),
  payments: z.boolean(),
});
const service = process.env.NEXT_PUBLIC_SUPABASE_URL + "/functions/v1/notify";

export async function notificationKey(): Promise<string | null> {
  await requireUser();
  try {
    const response = await fetch(service, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const { publicKey } = await response.json();
    return typeof publicKey === "string" ? publicKey : null;
  } catch {
    return null;
  }
}

export async function saveDevice(input: unknown): Promise<boolean> {
  const { supabase, user } = await requireUser();
  const parsed = device.safeParse(input);
  if (!parsed.success) return false;
  const { error } = await supabase.from("push_subscriptions").upsert({ ...parsed.data, user_id: user.id }, { onConflict: "endpoint" });
  return !error;
}

export async function readDevice(endpoint: unknown): Promise<{ budgets: boolean; payments: boolean } | null> {
  const { supabase, user } = await requireUser();
  if (typeof endpoint !== "string") return null;
  const { data } = await supabase.from("push_subscriptions").select("budgets, payments")
    .eq("user_id", user.id).eq("endpoint", endpoint).maybeSingle();
  return data;
}

export async function removeDevice(endpoint: unknown): Promise<boolean> {
  const { supabase, user } = await requireUser();
  if (typeof endpoint !== "string") return false;
  const { error } = await supabase.from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", endpoint);
  return !error;
}

export async function sendTest(): Promise<boolean> {
  const { supabase } = await requireUser();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  try {
    const response = await fetch(service, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(20_000),
      headers: { Authorization: "Bearer " + data.session.access_token },
    });
    return response.ok && (await response.json()).sent > 0;
  } catch {
    return false;
  }
}
