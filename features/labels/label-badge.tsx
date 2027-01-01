import { labelAppearance, labelIcons, type SavedLabel } from "./label-style";

export function LabelBadge({ label }: { label: SavedLabel }) {
  const appearance = labelAppearance(label.color);
  return (
    <span style={appearance.style} className={"inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium " + appearance.className}>
      <span aria-hidden="true" className="shrink-0">{labelIcons[label.icon].glyph}</span>
      <span className="min-w-0 break-words">{label.name}</span>
    </span>
  );
}
