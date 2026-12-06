import { createClient } from "@/lib/supabase/server";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

function unavailable() {
  return new Response("Deze bonfoto is niet beschikbaar.", {
    status: 404,
    headers: privateHeaders,
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Log in om je bonfoto te bekijken.", {
      status: 401,
      headers: privateHeaders,
    });
  }

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const path = transaction?.receipt_path;
  const ownerPrefix = user.id + "/";
  if (transactionError || typeof path !== "string" || !path.startsWith(ownerPrefix)) {
    return unavailable();
  }

  const filename = path.slice(ownerPrefix.length);
  const extension = /^[a-z0-9_-]+\.(jpe?g|png|webp)$/i.exec(filename)?.[1]?.toLowerCase();
  if (!extension) return unavailable();

  const { data: photo, error } = await supabase.storage
    .from("receipts")
    .download(path, {}, { cache: "no-store", signal: request.signal });
  if (error || !photo) return unavailable();

  const imageType = extension === "jpg" || extension === "jpeg" ? "jpeg" : extension;
  return new Response(photo, {
    headers: {
      ...privateHeaders,
      "Content-Type": "image/" + imageType,
      "Content-Disposition": 'inline; filename="bonfoto.' + extension + '"',
    },
  });
}
