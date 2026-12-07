import { labelColors, labelIcons, type SavedLabel } from "./label-style";

export function LabelBadge({ label }: { label: SavedLabel }) {
  return (
    <span className={"inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium " + labelColors[label.color].classes}>
      <span aria-hidden="true" className="shrink-0">{labelIcons[label.icon].glyph}</span>
      <span className="min-w-0 break-words">{label.name}</span>
    </span>
  );
}
