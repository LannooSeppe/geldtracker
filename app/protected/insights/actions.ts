"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "../actions/require-user";
import { parseAmountCents } from "../actions/parse-amount-cents";

const uuid = z.guid();
const home = "/protected/insights";
const refresh = () => revalidatePath("/protected", "layout");

export async function batch(ids: string[], mode: string, value: string) {
  const { supabase } = await requireUser();
  if (
    !z.array(uuid).min(1).max(100).safeParse(ids).success ||
    !["label", "trash", "split"].includes(mode) ||
    value.length > 3100
  )
    return "Controleer je selectie.";
  const { error } = await supabase.rpc("tracker_batch", {
    p_ids: ids,
    p_action: mode,
    p_value: value,
  });
  if (error)
    return error.message.includes("linked")
      ? "Een gedeelde uitgave of geboekte terugbetaling kan niet naar de prullenbak."
      : error.code === "23505"
        ? "Deze uitgave is al verdeeld."
        : "Actie mislukt. Controleer je selectie en de database-update.";
  refresh();
  return null;
}

export async function manage(form: FormData) {
  const { supabase: db, user } = await requireUser();
  const val = (key: string) => String(form.get(key) || "").trim();
  const op = val("op"),
    id = val("id");
  const tab =
    op === "unshare"
      ? "delen"
      : op === "import" || op === "trash"
        ? "herstel"
        : op.includes("rule")
          ? "regels"
          : op.includes("pot")
            ? "potjes"
            : "budget";
  function finish(status: string): never {
    redirect(home + "?tab=" + tab + "&result=" + status);
  }
  const own = { user_id: user.id };
  if (id && !uuid.safeParse(id).success) finish("invalid");
  if (op === "unshare") {
    if (!id || form.get("confirm") !== "yes") finish("invalid");
    const { error } = await db.rpc("tracker_batch", {
      p_ids: [id],
      p_action: op,
      p_value: "",
    });
    if (error) finish(error.message.includes("linked") ? "paid" : "failed");
  } else if (op === "import" || op === "trash") {
    if (!id || form.get("confirm") !== "yes") finish("invalid");
    const { error } = await db.rpc("tracker_recover", { p_id: id, p_kind: op });
    if (error) finish("conflict");
  } else if (op === "plan") {
    const payday = Number(val("day"));
    if (
      !Number.isInteger(payday) ||
      payday < 1 ||
      payday > 31 ||
      val("salary").length > 100
    )
      finish("invalid");
    if (
      (
        await db
          .from("tracker_plans")
          .upsert({ ...own, payday, salary: val("salary") })
      ).error
    )
      finish("failed");
  } else if (op === "rule") {
    const pattern = val("pattern").toLowerCase(),
      category = val("category");
    if (
      pattern.length < 2 ||
      pattern.length > 100 ||
      !category ||
      category.length > 100 ||
      category.toLowerCase() === "gemengd"
    )
      finish("invalid");
    if (
      (
        await db
          .from("tracker_rules")
          .upsert(
            { ...own, pattern, category },
            { onConflict: "user_id,pattern" },
          )
      ).error
    )
      finish("failed");
  } else if (op === "pot") {
    const name = val("name"),
      goal = parseAmountCents(val("goal"), { allowNegative: false }),
      allocated = parseAmountCents(val("allocated") || "0", {
        allowNegative: false,
      });
    if (!name || name.length > 60 || !goal || allocated === null)
      finish("invalid");
    const table = db.from("tracker_pots");
    const result = id
      ? await table
          .update({ name, goal, allocated })
          .eq("user_id", user.id)
          .eq("id", id)
          .select("id")
          .single()
      : await table.insert({ ...own, name, goal, allocated });
    if (result.error) finish("failed");
  } else if (
    (op === "drop-rule" || op === "drop-pot") &&
    id &&
    val("confirm") === "yes"
  ) {
    if (
      (
        await db
          .from(op === "drop-rule" ? "tracker_rules" : "tracker_pots")
          .delete()
          .eq("user_id", user.id)
          .eq("id", id)
          .select("id")
          .single()
      ).error
    )
      finish("failed");
  } else finish("invalid");
  refresh();
  finish(op === "import" ? "undone" : op === "trash" ? "restored" : "ok");
}
