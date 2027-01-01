"use client";

import { useEffect, useId, useRef, useState } from "react";
import { labelAppearance, labelGroups, labelIcons, type SavedLabel } from "./label-style";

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
  const appearance = style && labelAppearance(style.color);
  const favorites = labels.filter((label) => label.favorite);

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

  useEffect(() => {
    const form = selectRef.current?.form;
    function reset() {
      lastSuggested.current = "";
      setPicked(defaultValue);
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);

  const fieldColor = appearance?.className ?? (selected ? "bg-background" : "border-primary/30 bg-accent text-primary");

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
        style={appearance?.style}
        className={"mt-1 block h-11 w-full min-w-0 rounded-lg border px-3 text-sm " + fieldColor}
      >
        <option value="" disabled>{labels.length ? "Kies een label" : "Geen labels beschikbaar"}</option>
        {selected && !style && <option value={selected}>{selected}</option>}
        {favorites.length > 0 && (
          <optgroup label="★ Favorieten">{favorites.map(labelOption)}</optgroup>
        )}
        {labelGroups(labels).map(({ parent, children }) => {
          const otherChildren = children.filter((label) => !label.favorite);
          if (!otherChildren.length) return parent.favorite ? null : labelOption(parent);
          return (
            <optgroup key={parent.name} label={parent.name}>
              {!parent.favorite && labelOption(parent)}
              {otherChildren.map(labelOption)}
            </optgroup>
          );
        })}
      </select>
      {name === "category" && favorites.length > 0 && (
        <div role="group" aria-label="Snel een favoriet kiezen" className="mt-2 flex flex-wrap gap-1.5">
          {favorites.slice(0, 6).map((label) => (
            <button key={label.name} type="button" aria-pressed={selected === label.name}
              onClick={() => {
                lastSuggested.current = "";
                if (onChange) onChange(label.name);
                else setPicked(label.name);
              }}
              className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border bg-background px-3 text-sm aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold">
              <span aria-hidden="true">{labelIcons[label.icon].glyph}</span> <span className="min-w-0 truncate">{label.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function labelOption(label: SavedLabel) {
  return <option key={label.name} value={label.name}>{labelIcons[label.icon].glyph} {label.name}</option>;
}
