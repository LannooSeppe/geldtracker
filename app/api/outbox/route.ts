import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

function reply(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const invalid = () => reply({ error: "Controleer de invoer." }, 400);
export async function GET() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return reply({}, 401);
  const { data, error } = await db
    .from("accounts")
    .select("id,name")
    .eq("user_id", user.id)
    .is("archived_at", null)
    .order("created_at");
  return error ? reply({}, 503) : reply({ owner: user.id, accounts: data });
}
const entry = z.object({
  owner: z.guid(),
  token: z.guid(),
  account: z.guid(),
  day: z.iso.date().refine((d) => !d.startsWith("0000")),
  cents: z.coerce.number().int().positive().max(99999999999999),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(200),
});
export async function POST(request: Request) {
  if (
    request.headers.get("x-geldtracker") !== "outbox" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({}, 403);
  if (Number(request.headers.get("content-length")) > 3500000) return invalid();
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return reply({}, 401);
  const form = await request.formData().catch(() => null);
  if (!form) return invalid();
  const parsed = entry.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid();
  const v = parsed.data;
  if (v.owner !== user.id) return reply({}, 403);
  const photo = form.get("photo");
  let path = null;
  if (photo) {
    if (
      !(photo instanceof File) ||
      photo.type !== "image/jpeg" ||
      photo.size > 3145728 ||
      new Uint8Array(await photo.slice(0, 2).arrayBuffer()).join() !== "255,216"
    )
      return invalid();
    path = user.id + "/" + v.token + ".jpg";
    const { error } = await db.storage
      .from("receipts")
      .upload(path, photo, { contentType: "image/jpeg", upsert: false });
    if (
      error &&
      !["409", "Duplicate"].includes(
        String("statusCode" in error ? error.statusCode : ""),
      ) &&
      error.name !== "Duplicate" &&
      !/already exists/i.test(error.message)
    )
      return reply({}, 503);
  }
  const { data, error } = await db.rpc("tracker_deliver", {
    p_owner: user.id,
    p_token: v.token,
    p_account: v.account,
    p_day: v.day,
    p_cents: v.cents,
    p_category: v.category,
    p_description: v.description,
    p_photo: path,
  });
  if (error || !data)
    return reply({}, error?.message.includes("missing account") ? 409 : 503);
  revalidatePath("/protected", "layout");
  return reply({ token: v.token, booking: data });
}
