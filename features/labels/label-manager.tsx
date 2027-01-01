"use client";

import { ArrowUpDown, Check, Plus, Search, Star } from "lucide-react";
import { useState } from "react";
import { setLabelFavorite } from "./actions";
import { LabelDialog, countText, type Editing } from "./label-dialog";
import { labelAppearance, labelGroups, labelIcons, type SavedLabel } from "./label-style";
import { SortableLabelList } from "./sortable-label-list";

export function LabelManager({ labels, usage }: { labels: SavedLabel[]; usage: Record<string, number> | null }) {
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const groups = labelGroups(labels);
  const search = query.trim().toLocaleLowerCase("nl-BE");
  const matches = (label: SavedLabel) => label.name.toLocaleLowerCase("nl-BE").includes(search);
  // A matching main label shows all of its sublabels.
  const visible = groups.flatMap(({ parent, children }) => {
    const found = matches(parent) ? children : children.filter(matches);
    return found.length || matches(parent) ? [{ parent, children: found, total: children.length }] : [];
  });
  const known = new Set(labels.map((label) => label.name));
  const loose = Object.keys(usage ?? {}).filter((name) => !known.has(name) && name.toLocaleLowerCase("nl-BE").includes(search))
    .sort((a, b) => a.localeCompare(b, "nl-BE"));
  const count = (name: string) => usage && (usage[name] ?? 0);
  const add = (name: string, parent?: SavedLabel) => setEditing({
    kind: "new", label: { name, color: parent?.color ?? "slate", icon: parent?.icon ?? "tag", parentName: parent?.name },
  });

  return (
    <>
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Zoek een label</span>
          <Search aria-hidden="true" className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
          <input type="search" value={query} disabled={sorting} onChange={(event) => setQuery(event.target.value)} placeholder="Zoek een label"
            className="h-11 w-full rounded-xl border bg-card pl-10 pr-3 text-base disabled:opacity-50 sm:text-sm" />
        </label>
        <button type="button" onClick={() => add("")}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <Plus aria-hidden="true" size={17} /> Nieuw
        </button>
      </div>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <p className="text-sm text-muted-foreground">
          {sorting ? "Sleep aan de streepjes om te verplaatsen." : "Tik op een label om het aan te passen."}
        </p>
        <button type="button" aria-pressed={sorting} onClick={() => { setSorting(!sorting); setQuery(""); }}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary">
          {sorting ? <><Check aria-hidden="true" size={16} /> Klaar</> : <><ArrowUpDown aria-hidden="true" size={16} /> Volgorde wijzigen</>}
        </button>
      </div>

      {sorting ? (
        <SortableLabelList className="divide-y rounded-3xl border bg-card p-3" items={groups.map(({ parent, children }) => ({
          name: parent.name,
          content: (
            <div className="min-w-0 flex-1">
              <p className="flex min-h-11 items-center gap-2 font-semibold"><Tile label={parent} small /> <span className="min-w-0 break-words">{parent.name}</span></p>
              {children.length > 1 && (
                <details>
                  <summary className="min-h-11 cursor-pointer py-2.5 text-sm text-primary">Sublabels ordenen ({children.length})</summary>
                  <SortableLabelList items={children.map((label) => ({
                    name: label.name,
                    content: <p className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm"><Tile label={label} small /> <span className="min-w-0 break-words">{label.name}</span></p>,
                  }))} />
                </details>
              )}
            </div>
          ),
        }))} />
      ) : (
        <ul className="space-y-3">
          {visible.map(({ parent, children, total }) => (
            <li key={parent.name} className="overflow-hidden rounded-3xl border bg-card shadow-sm">
              <Row label={parent} main count={count(parent.name)} extra={total ? total + (total === 1 ? " sublabel" : " sublabels") : ""}
                onOpen={() => setEditing({ kind: "saved", label: parent })} />
              {children.length > 0 && (
                <ul className="divide-y border-t">
                  {children.map((label) => (
                    <li key={label.name}>
                      <Row label={label} count={count(label.name)} onOpen={() => setEditing({ kind: "saved", label })} />
                    </li>
                  ))}
                </ul>
              )}
              {!search && (
                <button type="button" onClick={() => add("", parent)} aria-label={"Sublabel toevoegen bij " + parent.name}
                  className="flex min-h-11 w-full items-center gap-2 border-t px-4 text-sm font-medium text-primary hover:bg-accent">
                  <Plus aria-hidden="true" size={15} /> Sublabel
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!sorting && search && !visible.length && !loose.length && (
        <div className="space-y-3 rounded-3xl border bg-card p-5 text-center">
          <p className="break-words">Geen label gevonden voor “{query.trim()}”.</p>
          <button type="button" onClick={() => add(query.trim().slice(0, 100))} className="min-h-11 font-semibold text-primary underline">Dit label toevoegen</button>
        </div>
      )}

      {!sorting && loose.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Niet in je lijst</h2>
          <p className="text-sm text-muted-foreground">Deze labels staan nog op transacties. Tik erop om ze te bewaren of de transacties te verplaatsen.</p>
          <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
            {loose.map((name) => {
              const label: SavedLabel = { name, color: "slate", icon: "tag" };
              return <li key={name}><Row label={label} count={count(name)} noFavorite onOpen={() => setEditing({ kind: "loose", label })} /></li>;
            })}
          </ul>
        </section>
      )}

      {editing && (
        <LabelDialog key={editing.kind + editing.label.name + editing.label.parentName} editing={editing} labels={labels} usage={count(editing.label.name)}
          hasChildren={editing.kind === "saved" && labels.some((label) => label.parentName === editing.label.name)}
          onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function Tile({ label, small }: { label: SavedLabel; small?: boolean }) {
  const { className, style } = labelAppearance(label.color);
  return (
    <span aria-hidden="true" style={style}
      className={"grid shrink-0 place-items-center border " + className + (small ? " size-8 rounded-lg text-sm" : " size-10 rounded-xl text-lg")}>
      {labelIcons[label.icon].glyph}
    </span>
  );
}

function Row({ label, main, count, extra, noFavorite, onOpen }: {
  label: SavedLabel; main?: boolean; count: number | null; extra?: string; noFavorite?: boolean; onOpen: () => void;
}) {
  const favorite = Boolean(label.favorite);
  const detail = [extra, count ? countText(count) : ""].filter(Boolean).join(" · ");
  return (
    <div className={"flex items-center pr-2 " + (main ? "bg-muted/50" : "")}>
      <button type="button" onClick={onOpen} className={"flex min-w-0 flex-1 items-center gap-3 px-4 text-left hover:bg-accent " + (main ? "min-h-16 py-3" : "min-h-12 py-2")}>
        <Tile label={label} small={!main} />
        <span className="min-w-0 flex-1">
          <span className={"block break-words " + (main ? "font-bold" : "text-sm font-medium")}>{label.name}</span>
          {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
        </span>
        <span className="sr-only">Bewerken</span>
      </button>
      {!noFavorite && (
        <form action={setLabelFavorite} className="shrink-0">
          <input type="hidden" name="name" value={label.name} />
          <input type="hidden" name="favorite" value={favorite ? "no" : "yes"} />
          <button type="submit" aria-label={"Favoriet: " + label.name} aria-pressed={favorite}
            title={favorite ? "Verwijder uit favorieten" : "Voeg toe aan favorieten"} className="grid size-11 place-items-center rounded-xl hover:bg-accent">
            <Star aria-hidden="true" size={18} className={favorite ? "fill-current text-amber-700 dark:text-amber-400" : "text-muted-foreground"} />
          </button>
        </form>
      )}
    </div>
  );
}
