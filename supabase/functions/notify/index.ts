// Runs every morning and sends each person only messages about their own money.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { dailyMessages, type Message } from "./messages.ts";
import { createKeys, send, type Device, type Keys } from "./push.ts";

type Subscription = Device & { user_id: string; budgets: boolean; payments: boolean };
const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (body: unknown, status = 200) => Response.json(body, { status });

async function config() {
  const { data, error } = await db.from("push_config").select("vapid, cron_key").single();
  if (error) throw error;
  if (!data.vapid) {
    // The first call makes the keys. A second call at the same moment keeps the first result.
    await db.from("push_config").update({ vapid: await createKeys() }).eq("id", true).is("vapid", null);
    const again = await db.from("push_config").select("vapid, cron_key").single();
    if (again.error || !again.data.vapid) throw again.error ?? new Error("Sleutels ontbreken");
    return again.data as { vapid: Keys; cron_key: string };
  }
  return data as { vapid: Keys; cron_key: string };
}

async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await page(from, from + 499);
    if (error || !data) throw error ?? new Error("Geen gegevens");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

async function deliver(devices: Subscription[], message: Pick<Message, "title" | "body" | "url">, keys: Keys) {
  let sent = 0;
  for (const device of devices) {
    const result = await send(device, JSON.stringify(message), keys, url);
    if (result === "sent") sent++;
    if (result === "gone") await db.from("push_subscriptions").delete().eq("endpoint", device.endpoint);
  }
  return sent;
}

async function notifyUser(user: string, devices: Subscription[], today: string, keys: Keys) {
  const month = today.slice(0, 7) + "-01";
  const [targets, expenses, fixed, repayments] = await Promise.all([
    all((from, to) => db.from("monthly_finance_targets").select("month, category, amount_cents, savings_paused")
      .eq("user_id", user).lte("month", month).order("month").order("category").range(from, to)),
    all((from, to) => db.from("transactions").select("amount_cents, category, receipt_items")
      .eq("user_id", user).eq("type", "expense").is("transfer_id", null)
      .gte("transaction_date", month).lte("transaction_date", today).order("id").range(from, to)),
    all((from, to) => db.from("recurring_expenses").select("id, description, amount_cents, starts_on, due_day, period")
      .eq("user_id", user).eq("active", true).order("id").range(from, to)),
    all((from, to) => db.from("repayments").select("id, recipient, amount_cents, due_on")
      .eq("user_id", user).eq("direction", "to_pay").is("transaction_id", null).gt("due_on", today).order("id").range(from, to)),
  ]);
  let sent = 0;
  for (const message of dailyMessages({ today, targets, expenses, fixed, repayments })) {
    const wanted = devices.filter((device) => device[message.kind]);
    if (!wanted.length) continue;
    // Claim the message first, so two runs at the same time never send it twice.
    const { error } = await db.from("push_sent").insert({ user_id: user, key: message.key.slice(0, 200) });
    if (error) continue;
    const delivered = await deliver(wanted, message, keys);
    if (!delivered) await db.from("push_sent").delete().eq("user_id", user).eq("key", message.key.slice(0, 200));
    sent += delivered;
  }
  return sent;
}

Deno.serve(async (request: Request) => {
  try {
    const { vapid, cron_key } = await config();
    if (request.method === "GET") return json({ publicKey: vapid.publicKey });
    if (request.method !== "POST") return json({ error: "Niet toegestaan" }, 405);

    if (request.headers.get("x-cron-key") === cron_key) {
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" }).format(new Date());
      const devices = await all<Subscription>((from, to) =>
        db.from("push_subscriptions").select("endpoint, p256dh, auth, user_id, budgets, payments").order("endpoint").range(from, to));
      let sent = 0, failed = 0;
      for (const user of new Set(devices.map((device) => device.user_id))) {
        try {
          sent += await notifyUser(user, devices.filter((device) => device.user_id === user), today, vapid);
        } catch (error) {
          failed++;
          console.error("Meldingen maken", (error as { code?: string })?.code ?? "fout");
        }
      }
      await db.from("push_sent").delete().lt("sent_at", new Date(Date.now() - 100 * 86400000).toISOString());
      return json({ sent, failed });
    }

    // A signed-in person can send a test to their own devices only.
    const token = request.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return json({ error: "Niet toegestaan" }, 401);
    const { data: own } = await db.from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id, budgets, payments").eq("user_id", data.user.id).limit(20);
    const sent = await deliver(own ?? [], { title: "Meldingen werken", body: "Zo ziet een melding van Geldtracker eruit.", url: "/protected" }, vapid);
    return json({ sent });
  } catch (error) {
    console.error("Meldingen", (error as { code?: string })?.code ?? "fout");
    return json({ error: "Mislukt" }, 500);
  }
});
