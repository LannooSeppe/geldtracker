import { Target, Repeat, PiggyBank, ArrowLeftRight, Users } from "lucide-react";
import { Directory } from "@/features/navigation/sections";
export default function Planning() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-4 sm:p-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        Planning
      </h1>
      <Directory
        label="Mijn planning"
        rows={[
          [
            "Budgetten",
            "/protected/budgets",
            Target,
            "Bestedingslimieten en je maandelijkse spaardoel",
          ],
          [
            "Vaste kosten",
            "/protected/recurring-expenses",
            Repeat,
            "Terugkerende betalingen beheren",
          ],
          [
            "Spaarpotjes",
            "/protected/insights?tab=potjes",
            PiggyBank,
            "Je spaargeld verdelen over doelen",
          ],
          [
            "Terugbetalingen",
            "/protected/planning/repayments",
            ArrowLeftRight,
            "Wat je moet betalen en nog ontvangt",
          ],
          [
            "Gedeelde kosten",
            "/protected/insights?tab=delen",
            Users,
            "Je aandeel in gedeelde uitgaven",
          ],
        ]}
      />
    </main>
  );
}
