"use client";

import { useState } from "react";
import { labelColors, labelSwatches, type LabelColor, type SavedLabel } from "./label-style";

export function LabelColorPalette({ color = "slate" }: { color?: SavedLabel["color"] }) {
  const [selected, setSelected] = useState(color);
  const choices: { key: SavedLabel["color"]; hex: string; name: string }[] =
    (Object.keys(labelSwatches) as LabelColor[]).map((key) => ({ key, hex: labelSwatches[key], name: labelColors[key].name }));
  // A label that already has its own colour keeps it until you pick another one.
  if (color.startsWith("#")) choices.push({ key: color, hex: color, name: "Huidige kleur" });

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium">Kleur</legend>
      <div className="flex flex-wrap gap-1">
        {choices.map(({ key, hex, name }) => (
          <label key={key} title={name}>
            <input type="radio" name="color" value={key} aria-label={name} checked={selected === key}
              onChange={() => setSelected(key)} className="peer sr-only" />
            <span aria-hidden="true" className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border bg-background peer-checked:ring-2 peer-checked:ring-inset peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:bg-accent">
              <span className="h-6 w-6 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
