import { LoaderCircle } from "lucide-react";

export function PageLoader({ label }: { label: string }) {
  return (
    <div data-page-loader role="status" className="pointer-events-none fixed inset-0 grid place-items-center px-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <LoaderCircle aria-hidden="true" className="h-8 w-8 text-primary motion-safe:animate-spin" />
        <p className="text-sm font-medium text-muted-foreground">{label}…</p>
      </div>
    </div>
  );
}
