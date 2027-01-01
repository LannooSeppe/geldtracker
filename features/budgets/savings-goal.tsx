import { PiggyBank } from "lucide-react";
import { euro } from "@/lib/format";
import { saveMonthlyTarget } from "./actions";
import { AmountField, primaryButton, quietButton } from "./amount-field";
import { defaultSavingsGoalCents } from "./monthly-targets";

// saved is null when the amount is unknown, for example without a savings account.
export function SavingsGoal({ month, goal, saved, paused, isCurrentMonth }: {
  month: string; goal: number; saved: number | null; paused: boolean; isCurrentMonth: boolean;
}) {
  const share = saved === null ? 0 : Math.max(0, Math.min(100, Math.floor((100 * saved) / goal)));
  const reached = saved !== null && saved >= goal;
  return (
    <section className="min-w-0 space-y-5 rounded-3xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"><PiggyBank aria-hidden size={20} /></span>
        <h2 className="text-lg font-bold">Spaardoel</h2>
        {paused && <span className="ml-auto rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">Gepauzeerd</span>}
      </div>

      <div className="flex items-center gap-5">
        {saved !== null && (
          <div role="meter" aria-label="Spaardoel" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}
            className={"relative size-28 shrink-0 " + (paused ? "opacity-50" : "")}>
            <svg viewBox="0 0 100 100" aria-hidden className="size-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-foreground/10" />
              {share > 0 && (
                <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round" pathLength={100}
                  strokeDasharray={share + " 100"} className={reached ? "stroke-emerald-500" : "stroke-primary"} />
              )}
            </svg>
            <span className="absolute inset-0 grid place-items-center text-xl font-bold tabular-nums">{share}%</span>
          </div>
        )}
        <div className="min-w-0 tabular-nums">
          {saved === null ? (
            <p className="text-2xl font-bold">{euro.format(goal / 100)}</p>
          ) : (
            <>
              <p className="break-words text-2xl font-bold">{euro.format(saved / 100)}</p>
              <p className="text-sm text-muted-foreground">van {euro.format(goal / 100)}</p>
            </>
          )}
          <p className={"mt-2 text-sm font-medium " + (reached && !paused ? "text-emerald-700 dark:text-emerald-400" : "")}>
            {paused ? "Deze maand telt niet mee."
              : saved === null ? "Je doel voor deze maand."
              : reached ? "Gelukt, je doel is bereikt!"
              : "Nog " + euro.format((goal - saved) / 100) + " te sparen"}
          </p>
        </div>
      </div>

      <form action={saveMonthlyTarget} className="space-y-3 border-t pt-4">
        <input type="hidden" name="month" value={month} />
        <input type="hidden" name="target" value="savings" />
        <AmountField key={goal} label="Hoeveel wil je deze maand sparen?" cents={goal} />
        <button name="intent" value="save" className={primaryButton}>Spaardoel opslaan</button>
        <div className="flex flex-wrap justify-center gap-x-2">
          {isCurrentMonth && (
            <button name="intent" value={paused ? "resume" : "pause"} formNoValidate className={quietButton}>
              {paused ? "Spaardoel hervatten" : "Deze maand pauzeren"}
            </button>
          )}
          {goal !== defaultSavingsGoalCents && (
            <button name="intent" value="remove" formNoValidate className={quietButton}>Terug naar € 500</button>
          )}
        </div>
      </form>
      <p className="text-xs text-muted-foreground">Overschrijvingen naar je spaarrekeningen tellen mee, min wat je er weer afhaalt.</p>
    </section>
  );
}
