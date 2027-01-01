"use client";

import { useState } from "react";
import { coverBackground, profileAccents, profileCovers, type ProfileCover } from "./profile-options";

export function ProfileAppearanceFields({ initialHue, initialCover }: {
  initialHue: number | null;
  initialCover: ProfileCover;
}) {
  const [hue, setHue] = useState(initialHue);
  const [cover, setCover] = useState(initialCover);
  const covers = Object.entries(profileCovers) as [ProfileCover, string][];

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="font-medium">Accentkleur</legend>
        <input type="hidden" name="accentHue" value={hue ?? ""} />
        <div className="flex flex-wrap gap-2">
          {profileAccents.map((accent) => (
            <button key={accent.name} type="button" aria-pressed={hue === accent.hue}
              onClick={() => setHue(accent.hue)}
              className="flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:bg-muted">
              <span aria-hidden="true" className="size-3 rounded-full ring-1 ring-black/10" style={{ backgroundColor: accent.swatch }} />
              {accent.name}
            </button>
          ))}
        </div>
        <label className="block text-sm">
          Eigen kleur
          <input type="range" min={0} max={359} value={hue ?? 347}
            onChange={(event) => setHue(event.currentTarget.valueAsNumber)}
            className="mt-1 block min-h-9 w-full cursor-pointer"
            style={{ accentColor: `hsl(${hue ?? 347} 60% 41%)` }} />
        </label>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="font-medium">Profielachtergrond</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {covers.map(([value, name]) => (
            <label key={value} className="cursor-pointer rounded-xl border p-1.5 focus-within:ring-2 focus-within:ring-ring has-[:checked]:border-primary has-[:checked]:bg-muted">
              <input className="sr-only" type="radio" name="cover" value={value}
                checked={cover === value} onChange={() => setCover(value)} />
              <span aria-hidden="true" className="block h-10 rounded-lg" style={{ background: coverBackground(value, hue) }} />
              <span className="block px-1 py-1 text-sm">{name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
