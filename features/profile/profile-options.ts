export const avatarBucket = "profile-avatars";
export const avatarLimit = 96 * 1024;
export const avatarSize = 256;

export function avatarPath(userId: string) {
  return userId + "/avatar.jpg";
}

export const profileAccents = [
  { name: "Roos", hue: null, swatch: "#be185d" },
  { name: "Oceaan", hue: 209, swatch: "#237bc2" },
  { name: "Smaragd", hue: 156, swatch: "#04896a" },
  { name: "Lavendel", hue: 267, swatch: "#834ac6" },
  { name: "Goud", hue: 38, swatch: "#9b650f" },
] as const;

export const profileCovers = {
  gradient: "Verloop",
  glow: "Lichtgloed",
  lines: "Lijnen",
  plain: "Effen",
} as const;

export type ProfileCover = keyof typeof profileCovers;

export function isProfileCover(value: unknown): value is ProfileCover {
  return typeof value === "string" && Object.hasOwn(profileCovers, value);
}

export function isProfileHue(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 359;
}

export function coverBackground(cover: ProfileCover, hue: number | null) {
  const accent = hue ?? 347;
  const color = `hsl(${accent} 70% 41%)`;
  const deep = `hsl(${(accent + 32) % 360} 45% 21%)`;
  const base = `linear-gradient(125deg, ${color}, ${deep})`;
  if (cover === "plain") return color;
  if (cover === "lines") return `repeating-linear-gradient(130deg, transparent 0 15px, #ffffff24 15px 16px), ${base}`;
  if (cover === "glow") return `radial-gradient(ellipse at 75% 15%, hsl(${(accent + 28) % 360} 75% 63%), transparent 58%), ${base}`;
  return base;
}
