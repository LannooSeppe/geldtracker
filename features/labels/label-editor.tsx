"use client";

import { useState } from "react";
import { manageSavedLabel } from "./actions";
import { LabelBadge } from "./label-badge";
import type { SavedLabel } from "./label-style";
import { LabelStyleFields } from "./label-style-fields";

const fieldClass = "mt-1 block h-11 w-full min-w-0 rounded-lg border bg-background px-3";

export function ParentField({ parents, label }: { parents: string[]; label?: SavedLabel }) {
  const choices = parents.filter((name) => name !== label?.name);
  return (
    <label className="block min-w-0 text-sm">
      Hoofdcategorie
      <select name="parent" defaultValue={label?.parentName && choices.includes(label.parentName) ? label.parentName : ""} className={fieldClass}>
        <option value="">Zelf een hoofdcategorie</option>
        {choices.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </label>
  );
}

// Every form holds all colors and icons. Building them on first open keeps the page small.
export function LabelEditor({ label, parents, hasChildren, parentEditor }: {
  label: SavedLabel; parents: string[]; hasChildren?: boolean; parentEditor?: boolean;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="min-w-0 flex-1 rounded-lg" onToggle={(event) => {
      // The toggle of a nested details element bubbles in React.
      if (event.target === event.currentTarget && event.currentTarget.open) setOpened(true);
    }}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 hover:bg-accent [&::-webkit-details-marker]:hidden">
        {parentEditor ? <span className="text-sm font-medium">Hoofdcategorie bewerken</span> : <LabelBadge label={label} />}
        {!parentEditor && <span className="shrink-0 text-xs text-muted-foreground">Bewerken</span>}
      </summary>
      {opened && (
        <form action={manageSavedLabel} className="space-y-3 p-2">
          <input type="hidden" name="name" value={label.name} />
          {!hasChildren && <ParentField parents={parents} label={label} />}
          <LabelStyleFields label={label} />
          <div className="flex flex-wrap items-center gap-2">
            <button name="intent" value="save" className="min-h-11 rounded-lg bg-primary px-4 text-sm text-primary-foreground">Opslaan</button>
            <button name="intent" value="remove" formNoValidate aria-label={"Verwijder " + label.name}
              className="min-h-11 rounded-lg px-2 text-sm text-destructive hover:bg-accent">Verwijderen</button>
          </div>
        </form>
      )}
    </details>
  );
}
