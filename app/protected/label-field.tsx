"use client";

import { useId, useRef, type ChangeEvent } from "react";

export function LabelField({ labels, name, value, defaultValue, onChange }: {
  labels: string[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function chooseLabel(event: ChangeEvent<HTMLSelectElement>) {
    const label = event.currentTarget.value;
    if (!label) return;
    if (onChange) onChange(label);
    else if (inputRef.current) inputRef.current.value = label;
    event.currentTarget.value = "";
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium">Label</label>
      <input
        ref={inputRef}
        id={id}
        name={name}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        required
        placeholder="Bijv. boodschappen"
        className="mt-1 block w-full rounded-lg border bg-background p-2"
      />
      {labels.length > 0 && (
        <select
          aria-label="Kies een opgeslagen label"
          defaultValue=""
          onChange={chooseLabel}
          className="mt-1 block w-full rounded-lg border bg-background p-2 text-sm"
        >
          <option value="" disabled>Kies een opgeslagen label</option>
          {labels.map((label) => <option key={label} value={label}>{label}</option>)}
        </select>
      )}
    </div>
  );
}
