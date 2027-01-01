export const primaryButton = "min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90";
export const quietButton = "min-h-11 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground";

export function AmountField({ label, cents }: { label: string; cents?: number }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <span className="mt-1 flex h-12 items-center rounded-xl border bg-background focus-within:ring-2 focus-within:ring-primary">
        <span aria-hidden className="pl-4 text-lg text-muted-foreground">€</span>
        <input name="amount" inputMode="decimal" autoComplete="off" required placeholder="0,00"
          defaultValue={cents === undefined ? undefined : (cents / 100).toFixed(2).replace(".", ",")}
          className="h-full w-full min-w-0 bg-transparent px-3 text-lg font-semibold tabular-nums outline-none placeholder:font-normal" />
      </span>
    </label>
  );
}
