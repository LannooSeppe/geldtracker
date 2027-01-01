export function Meter({ label, amount, limit, color = "bg-primary" }: {
  label: string; amount: number; limit: number; color?: string;
}) {
  const value = limit > 0 ? Math.max(0, Math.min(100, Math.round(100 * amount / limit))) : 0;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}
      className="h-2 overflow-hidden rounded-full bg-foreground/10">
      <div className={"h-full rounded-full " + color} style={{ width: value + "%" }} />
    </div>
  );
}
