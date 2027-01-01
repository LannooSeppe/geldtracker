import { cache } from "react";
import { requireUser } from "@/lib/supabase/require-user";
import { isProfileCover, isProfileHue, type ProfileCover } from "./profile-options";

type Profile = {
  firstName: string;
  lastName: string;
  accentHue: number | null;
  cover: ProfileCover;
};

export const getCurrentProfile = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("profiles")
    .select("first_name, last_name, accent_hue, cover")
    .eq("user_id", user.id)
    .maybeSingle();

  const profile: Profile = {
    firstName: data?.first_name ?? "",
    lastName: data?.last_name ?? "",
    accentHue: isProfileHue(data?.accent_hue) ? data.accent_hue : null,
    cover: isProfileCover(data?.cover) ? data.cover : "gradient",
  };
  return { supabase, user, profile, profileUnavailable: Boolean(error) };
});
