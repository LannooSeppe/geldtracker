"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { saveLabelColor } from "./actions/saved-label";
import { labelColors, type CustomLabelColor, type LabelColor, type SavedLabel } from "./label-style";

const paletteContext = createContext<{
  colors: CustomLabelColor[];
  remember: (color: CustomLabelColor) => void;
} | null>(null);

export function LabelPaletteProvider({ initialColors, children }: { initialColors: CustomLabelColor[]; children: ReactNode }) {
  const [added, setAdded] = useState<CustomLabelColor[]>([]);
  return (
    <paletteContext.Provider value={{
      colors: [...new Set([...initialColors, ...added])],
      remember: (color) => setAdded((colors) => colors.includes(color) ? colors : [...colors, color]),
    }}>
      {children}
    </paletteContext.Provider>
  );
}

const samples: Record<LabelColor, string> = {
  slate: "#64748b", teal: "#14b8a6", green: "#10b981", blue: "#0284c7",
  violet: "#8b5cf6", rose: "#f43f5e", amber: "#f59e0b", orange: "#f97316",
  red: "#dc2626", yellow: "#eab308", lime: "#84cc16", emerald: "#047857",
  cyan: "#06b6d4", sky: "#7dd3fc", indigo: "#4f46e5", purple: "#a855f7",
  fuchsia: "#d946ef", pink: "#ec4899", stone: "#a8a29e", zinc: "#3f3f46",
};

function colorHex(hue: number, saturation: number, lightness: number): CustomLabelColor {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const rgb = [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12;
    const channel = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(channel * 255).toString(16).padStart(2, "0");
  });
  return `#${rgb.join("")}`;
}

export function LabelColorPalette({ color = "slate" }: { color?: SavedLabel["color"] }) {
  const palette = useContext(paletteContext);
  const [selected, setSelected] = useState(color);
  const [hue, setHue] = useState(330);
  const [saturation, setSaturation] = useState(65);
  const [lightness, setLightness] = useState(55);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const preview = colorHex(hue, saturation, lightness);
  const custom = [...new Set([...(palette?.colors ?? []), ...(color.startsWith("#") ? [color] : [])])];
  const choices = [
    ...(Object.keys(samples) as LabelColor[]).map((key) => ({ key, hex: samples[key], name: labelColors[key].name })),
    ...custom.map((key) => ({ key, hex: key, name: "Eigen kleur " + key })),
  ];

  function addColor() {
    setNotice("");
    startTransition(async () => {
      try {
        if (await saveLabelColor(preview)) {
          palette?.remember(preview);
          setSelected(preview);
          setNotice("Kleur toegevoegd en geselecteerd.");
          return;
        }
      } catch {
        // Keep the current selection so the label can still be saved.
      }
      setNotice("De kleur kon niet worden toegevoegd. Probeer opnieuw.");
    });
  }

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
      <details className="mt-2 rounded-xl border bg-background px-3">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">Eigen kleur maken</summary>
        <div className="space-y-3 pb-3">
          <div className="flex items-center gap-3 text-sm">
            <span aria-hidden="true" className="h-10 w-16 rounded-lg border" style={{ backgroundColor: preview }} />
            <output className="font-mono">{preview.toUpperCase()}</output>
          </div>
          <label className="block text-sm">
            Tint
            <input type="range" min={0} max={359} value={hue} onChange={(event) => setHue(event.currentTarget.valueAsNumber)}
              className="mt-2 block h-8 w-full cursor-pointer rounded-full accent-primary"
              style={{ backgroundImage: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }} />
          </label>
          <label className="block text-sm">
            Verzadiging
            <input type="range" min={0} max={100} value={saturation} onChange={(event) => setSaturation(event.currentTarget.valueAsNumber)}
              className="mt-1 block h-8 w-full cursor-pointer accent-primary" />
          </label>
          <label className="block text-sm">
            Lichtheid
            <input type="range" min={0} max={100} value={lightness} onChange={(event) => setLightness(event.currentTarget.valueAsNumber)}
              className="mt-1 block h-8 w-full cursor-pointer accent-primary" />
          </label>
          <button type="button" disabled={pending} onClick={addColor} className="min-h-11 rounded-lg border px-3 text-sm font-medium hover:bg-accent disabled:opacity-60">
            {pending ? "Kleur toevoegen…" : "Kleur toevoegen aan raster"}
          </button>
          {notice && <p role="status" className="text-sm">{notice}</p>}
        </div>
      </details>
    </fieldset>
  );
}
