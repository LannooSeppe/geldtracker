import { Check } from "lucide-react";

const names = ["Rekening", "Screenshots", "Nakijken", "Klaar"];

export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Stappen" className="grid grid-cols-4 gap-1.5 text-center text-xs font-medium sm:gap-2">
      {names.map((name, i) => {
        const done = i + 1 < current || current === 4;
        const active = i + 1 === current;
        return (
          <li key={name} aria-current={active ? "step" : undefined}
            className={active || done ? "text-foreground" : "text-muted-foreground"}>
            <span className={"mb-1.5 block h-1.5 rounded-full " + (active || done ? "bg-primary" : "bg-muted")} />
            {done && <Check aria-label="Klaar" size={13} className="mr-1 hidden text-primary sm:inline" />}
            {name}
          </li>
        );
      })}
    </ol>
  );
}
