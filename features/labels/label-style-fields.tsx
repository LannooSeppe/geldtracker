import { labelIcons, type SavedLabel } from "./label-style";
import { LabelColorPalette } from "./label-color-palette";
const choice = "grid h-11 w-11 cursor-pointer place-items-center rounded-xl border bg-background text-xl peer-checked:border-primary peer-checked:ring-2 peer-checked:ring-inset peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:bg-accent";

export function LabelStyleFields({ label }: { label?: SavedLabel }) {
  return (
    <div className="space-y-3">
      <LabelColorPalette color={label?.color} />
      <fieldset className="min-w-0">
        <legend className="mb-1 text-sm font-medium">Icoon</legend>
        <div className="max-h-56 overflow-y-auto rounded-xl border p-2">
          <div className="flex flex-wrap gap-1">
            {Object.entries(labelIcons).map(([key, icon]) => (
              <label key={key} title={icon.name}>
                <input type="radio" name="icon" value={key} aria-label={icon.name}
                  defaultChecked={(label?.icon ?? "tag") === key} className="peer sr-only" />
                <span aria-hidden="true" className={choice}>{icon.glyph}</span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>
    </div>
  );
}
