export type LabelMove = {
  name: string;
  target: string;
  placement: "before" | "after";
};

export function reorderLabels<T extends { name: string }>(labels: T[], move: LabelMove): T[] {
  const from = labels.findIndex(({ name }) => name === move.name);
  const target = labels.findIndex(({ name }) => name === move.target);
  if (from < 0 || target < 0 || from === target) return labels;

  const to = target + (move.placement === "after" ? 1 : 0) - (from < target ? 1 : 0);
  if (from === to) return labels;

  const next = [...labels];
  const [label] = next.splice(from, 1);
  next.splice(to, 0, label);
  return next;
}
