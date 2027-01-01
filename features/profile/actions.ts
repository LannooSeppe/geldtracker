"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { authEmailUrl } from "@/lib/auth-email-origin";
import { requireUser } from "@/lib/supabase/require-user";
import { avatarBucket, avatarLimit, avatarPath, isProfileCover, isProfileHue } from "./profile-options";

function finish(status: string): never {
  revalidatePath("/protected", "layout");
  redirect("/protected/profile?status=" + status, RedirectType.replace);
}

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await requireUser();
  const firstName = formData.get("firstName");
  const lastName = formData.get("lastName");
  const hue = formData.get("accentHue");
  const cover = formData.get("cover");
  if (typeof firstName !== "string" || typeof lastName !== "string" || firstName.trim().length > 60 ||
      lastName.trim().length > 60 || typeof hue !== "string" ||
      (hue !== "" && (!/^\d{1,3}$/.test(hue) || !isProfileHue(Number(hue)))) || !isProfileCover(cover)) {
    finish("profile-invalid");
  }
  const { error } = await supabase.from("profiles").upsert({
    user_id: user.id,
    first_name: firstName.trim(),
    last_name: lastName.trim(),
    accent_hue: hue === "" ? null : Number(hue),
    cover,
  });
  finish(error ? "profile-failed" : "profile-saved");
}

export async function saveAvatar(formData: FormData) {
  const { supabase, user } = await requireUser();
  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size < 5 || photo.size > avatarLimit) {
    finish("avatar-invalid");
  }
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) {
    finish("avatar-invalid");
  }

  const { error } = await supabase.storage.from(avatarBucket).upload(avatarPath(user.id), photo, {
    upsert: true,
    contentType: "image/jpeg",
    cacheControl: "0",
  });
  finish(error ? "avatar-failed" : "avatar-saved");
}

export async function removeAvatar() {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.storage.from(avatarBucket).remove([avatarPath(user.id)]);
  finish(error ? "avatar-failed" : "avatar-removed");
}

export async function requestEmailChange(formData: FormData) {
  const { supabase, user } = await requireUser();
  const email = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!email.success || email.data.toLowerCase() === user.email?.toLowerCase()) finish("email-invalid");
  const { error } = await supabase.auth.updateUser({ email: email.data }, { emailRedirectTo: authEmailUrl("/auth/confirm") });
  finish(error ? "email-failed" : "email-requested");
}
