import { createClient } from "@/lib/supabase/server";
import { receiptPhotoExtension } from "../../../../protected/receipt-photo";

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
  const extension = receiptPhotoExtension(path, user.id);
  if (transactionError || typeof path !== "string" || !extension) return unavailable();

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
