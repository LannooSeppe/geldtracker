"use client";

import { useEffect, useId, useRef, useState } from "react";
import { labelColors, labelIcons, type SavedLabel } from "./label-style";

export const receiptLabelSuggestion = "geldtracker:receipt-label-suggestion";

export function LabelField({ labels, name, value, defaultValue = "", onChange }: {
  labels: SavedLabel[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  const lastSuggested = useRef("");
  const [picked, setPicked] = useState(defaultValue);
  const selected = value ?? picked;
  const style = labels.find((label) => label.name === selected);

  useEffect(() => {
    const select = selectRef.current;
    if (name !== "category" || !select) return;

    function applySuggestion(event: Event) {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string" || !event.detail.trim()) return;
      if (select?.value && select.value !== lastSuggested.current) return;

      const key = event.detail.toLocaleLowerCase("nl-BE");
      const match = labels.find((label) => label.name.toLocaleLowerCase("nl-BE") === key);
      const suggestion = match?.name ?? event.detail;
      lastSuggested.current = suggestion;
      setPicked(suggestion);
    }

    select.addEventListener(receiptLabelSuggestion, applySuggestion);
    return () => select.removeEventListener(receiptLabelSuggestion, applySuggestion);
  }, [labels, name]);

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium">Label</label>
      <select
        ref={selectRef}
        id={id}
        name={name}
        value={selected}
        onChange={(event) => {
          const label = event.target.value;
          lastSuggested.current = "";
          if (onChange) onChange(label);
          else setPicked(label);
        }}
        required
        className={"mt-1 block w-full min-w-0 rounded-lg border p-2 text-sm " + (style ? labelColors[style.color].classes : "bg-background")}
      >
        <option value="" disabled>{labels.length ? "Kies een label" : "Geen labels beschikbaar"}</option>
        {selected && !style && <option value={selected}>{selected}</option>}
        {labels.map((label) => (
          <option key={label.name} value={label.name}>{labelIcons[label.icon].glyph} {label.name}</option>
        ))}
      </select>
    </div>
  );
}
