"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseAmountCents } from "./parse-amount-cents";
import { requireUser } from "./require-user";

export async function addAccount(formData: FormData) {
  const { supabase } = await requireUser();

  const name = String(formData.get("name") ?? "").trim();
  const type = formData.get("type");
  const openingBalanceCents = parseAmountCents(formData.get("balance"));

  if (
    !name ||
    (type !== "checking" && type !== "savings") ||
    openingBalanceCents === null
  ) {
    redirect("/protected?status=invalid");
  }

  const { error } = await supabase.from("accounts").insert({
    name,
    type,
    opening_balance_cents: openingBalanceCents,
  });

  if (error) redirect("/protected?status=failed");

  revalidatePath("/protected");
  redirect("/protected?status=added");
}
