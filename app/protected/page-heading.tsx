import { BackLink } from "@/components/back-link";

export function PageHeading({
  title,
  backHref,
  backLabel,
}: {
  title: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <header className="flex items-center gap-3">
      <BackLink href={backHref} label={backLabel} />
      <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
    </header>
  );
}
