import { labelAppearance, labelIcons, type SavedLabel } from "./label-style";

export function LabelTile({ label, small }: { label: SavedLabel; small?: boolean }) {
  const { className, style } = labelAppearance(label.color);
  return (
    <span aria-hidden="true" style={style}
      className={"grid shrink-0 place-items-center border " + className + (small ? " size-8 rounded-lg text-sm" : " size-10 rounded-xl text-lg")}>
      {labelIcons[label.icon].glyph}
    </span>
  );
}
