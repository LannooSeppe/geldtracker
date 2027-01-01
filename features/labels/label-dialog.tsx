"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { manageSavedLabel } from "./actions";
import { LabelBadge } from "./label-badge";
import { isCustomLabelColor, isLabelColor, isLabelIcon, labelGroups, labelIcons, type SavedLabel } from "./label-style";
import { LabelStyleFields } from "./label-style-fields";
import { renameCategory } from "./rename-category";

const field = "mt-1 block h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base";
const primary = "min-h-11 w-full rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60";
export const countText = (n: number) => n.toLocaleString("nl-BE") + (n === 1 ? " transactie" : " transacties");

export type Editing = {
  label: SavedLabel;
  // "new" has no name yet, "loose" is only used on transactions and is not in the label list.
  kind: "new" | "saved" | "loose";
};

export function LabelDialog({ editing, labels, usage, hasChildren, onClose }: {
  editing: Editing;
  labels: SavedLabel[];
  usage: number | null;
  hasChildren: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { kind } = editing;
  const [label, setLabel] = useState(editing.label);
  const [target, setTarget] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  const same = (name: string) => name.trim().toLocaleLowerCase("nl-BE");
  const duplicate = kind === "new" && labels.some((other) => same(other.name) === same(label.name));
  const parents = labelGroups(labels).map(({ parent }) => parent.name).filter((name) => name !== editing.label.name);

  async function run(action: (form: FormData) => Promise<void>, form: FormData) {
    try {
      await action(form);
    } finally {
      onClose();
    }
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="label-dialog-title"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="gt-label-dialog m-auto max-h-[88dvh] w-[min(100%,32rem)] overflow-y-auto overscroll-contain rounded-3xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/60">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-card px-4 py-3">
        <h2 id="label-dialog-title" className="min-w-0 break-words text-lg font-bold">
          {kind === "new" ? "Nieuw label" : kind === "loose" ? "Label bewaren" : "Label bewerken"}
        </h2>
        <button type="button" onClick={onClose} aria-label="Sluiten" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-accent"><X size={19} /></button>
      </div>
      <div className="space-y-5 p-4">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <LabelBadge label={{ ...label, name: label.name.trim() || "Voorbeeld" }} />
          {kind !== "new" && usage !== null && countText(usage)}
        </p>

        <form action={(form) => run(manageSavedLabel, form)} className="space-y-4" onChange={(event) => {
          const values = new FormData(event.currentTarget);
          const color = values.get("color"), icon = values.get("icon");
          setLabel((old) => ({
            ...old,
            name: String(values.get("name") ?? ""),
            color: isLabelColor(color) || isCustomLabelColor(color) ? color : old.color,
            icon: isLabelIcon(icon) ? icon : old.icon,
          }));
        }}>
          {kind === "new" ? (
            <label className="block text-sm font-medium">
              Naam
              <input name="name" required maxLength={100} autoComplete="off" autoFocus placeholder="Bijv. Skimateriaal" defaultValue={label.name}
                aria-invalid={duplicate} aria-describedby={duplicate ? "label-duplicate" : undefined} className={field} />
              {duplicate && <span id="label-duplicate" role="alert" className="mt-1 block text-destructive">Dit label bestaat al.</span>}
            </label>
          ) : <input type="hidden" name="name" value={editing.label.name} />}
          {hasChildren ? (
            <p className="text-sm text-muted-foreground">Dit is een hoofdlabel met sublabels.</p>
          ) : (
            <label className="block text-sm font-medium">
              Hoort bij
              <select name="parent" defaultValue={editing.label.parentName ?? ""} className={field}>
                <option value="">Niets, dit is een hoofdlabel</option>
                {parents.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          )}
          <LabelStyleFields label={editing.label} />
          <div className="sticky bottom-0 -mx-4 border-t bg-card px-4 py-3">
            <Submit name="intent" value="save" disabled={duplicate} className={primary}>
              {kind === "new" ? "Label toevoegen" : "Opslaan"}
            </Submit>
          </div>
        </form>

        {kind !== "new" && Boolean(usage) && (
          <details className="group rounded-2xl border px-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Transacties naar een ander label verplaatsen</summary>
            <form action={(form) => run(renameCategory, form)} className="space-y-3 pb-4 text-sm">
              <input type="hidden" name="from" value={editing.label.name} />
              <input type="hidden" name="confirm" value="yes" />
              <p className="text-muted-foreground">
                Handig om twee labels samen te voegen. {countText(usage ?? 0)} met {editing.label.name} {usage === 1 ? "krijgt" : "krijgen"} het label dat je hier kiest. Bedragen en bonartikelen blijven gelijk.
              </p>
              <label className="block font-medium">
                Nieuw label
                <select name="to" required value={target} onChange={(event) => setTarget(event.target.value)} className={field}>
                  <option value="" disabled>Kies een label</option>
                  {labels.filter((other) => other.name !== editing.label.name).map((other) => (
                    <option key={other.name} value={other.name}>{labelIcons[other.icon].glyph} {other.name}</option>
                  ))}
                </select>
              </label>
              <Submit disabled={!target} className={primary}>
                {target ? countText(usage ?? 0) + " naar " + target : "Verplaatsen"}
              </Submit>
            </form>
          </details>
        )}

        {kind === "saved" && (
          <details className="rounded-2xl border px-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-destructive">Label verwijderen</summary>
            <form action={(form) => run(manageSavedLabel, form)} className="space-y-3 pb-4 text-sm">
              <input type="hidden" name="name" value={editing.label.name} />
              <p className="text-muted-foreground">
                Je kunt dit label dan niet meer kiezen. Je transacties blijven bestaan en houden hun label.
                {hasChildren ? " De sublabels worden hoofdlabels." : ""}
              </p>
              <Submit name="intent" value="remove" className="min-h-11 w-full rounded-xl border border-destructive px-4 font-semibold text-destructive disabled:opacity-60">
                {editing.label.name} verwijderen
              </Submit>
            </form>
          </details>
        )}
      </div>
    </dialog>
  );
}

function Submit({ disabled, children, ...props }: React.ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button {...props} disabled={pending || disabled}>{pending ? "Even geduld…" : children}</button>;
}
