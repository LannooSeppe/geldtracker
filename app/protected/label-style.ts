export const labelColors = {
  slate: { name: "Grijs", classes: "border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100" },
  teal: { name: "Turkoois", classes: "border-teal-200 bg-teal-100 text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200" },
  green: { name: "Groen", classes: "border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  blue: { name: "Blauw", classes: "border-sky-200 bg-sky-100 text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200" },
  violet: { name: "Paars", classes: "border-violet-200 bg-violet-100 text-violet-900 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200" },
  rose: { name: "Roze", classes: "border-rose-200 bg-rose-100 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200" },
  amber: { name: "Geel", classes: "border-amber-200 bg-amber-100 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  orange: { name: "Oranje", classes: "border-orange-200 bg-orange-100 text-orange-950 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-200" },
};

export const labelIcons = {
  tag: { glyph: "🏷️", name: "Label" },
  subscriptions: { glyph: "🔁", name: "Abonnement" },
  shopping: { glyph: "🛒", name: "Winkelwagen" },
  gift: { glyph: "🎁", name: "Cadeau" },
  health: { glyph: "🩺", name: "Gezondheid" },
  cafe: { glyph: "☕", name: "Koffie" },
  household: { glyph: "🧹", name: "Huishouden" },
  pets: { glyph: "🐾", name: "Huisdieren" },
  home: { glyph: "🏠", name: "Woning" },
  care: { glyph: "🧴", name: "Verzorging" },
  phone: { glyph: "📱", name: "Telefoon" },
  clothes: { glyph: "👕", name: "Kleding" },
  salary: { glyph: "💶", name: "Geld" },
  sport: { glyph: "🏃", name: "Sport" },
  transport: { glyph: "🚆", name: "Vervoer" },
  insurance: { glyph: "🛡️", name: "Schild" },
  food: { glyph: "🍽️", name: "Voeding" },
  leisure: { glyph: "🎟️", name: "Vrije tijd" },
  energy: { glyph: "⚡", name: "Energie" },
  travel: { glyph: "✈️", name: "Reizen" },
  study: { glyph: "📚", name: "Studie" },
  savings: { glyph: "🐷", name: "Sparen" },
};

export type LabelColor = keyof typeof labelColors;
export type LabelIcon = keyof typeof labelIcons;
export type SavedLabel = { name: string; color: LabelColor; icon: LabelIcon };

export function isLabelColor(value: unknown): value is LabelColor {
  return typeof value === "string" && Object.hasOwn(labelColors, value);
}

export function isLabelIcon(value: unknown): value is LabelIcon {
  return typeof value === "string" && Object.hasOwn(labelIcons, value);
}

export function plainLabels(names: string[]): SavedLabel[] {
  return names.map((name) => ({ name, color: "slate", icon: "tag" }));
}
