export function PageLoader({ label }: { label: string }) {
  return (
    <div
      data-page-loader
      role="status"
      className="mx-auto w-full max-w-4xl space-y-4 py-4"
    >
      <p className="text-sm font-medium text-muted-foreground">{label}…</p>
      <div
        aria-hidden
        className="space-y-5 rounded-3xl border bg-card p-5 motion-safe:animate-pulse"
      >
        <div className="h-4 w-1/4 rounded bg-muted" />
        <div className="h-9 w-2/5 rounded bg-primary/15" />
        {[0, 1, 2].map((n) => (
          <div key={n} className="flex items-center gap-3 border-t pt-4">
            <span className="size-10 rounded-xl bg-muted" />
            <span className="h-4 w-1/3 rounded bg-muted" />
            <span className="ml-auto h-4 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
