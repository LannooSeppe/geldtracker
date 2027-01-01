import { Suspense } from "react";
import { PageHeading } from "@/components/page-heading";
import { PageLoader } from "@/components/page-loader";
import { BudgetPanel } from "@/features/insights/budget-panel";
import { PotsPanel } from "@/features/insights/pots-panel";
import { PricesPanel } from "@/features/insights/prices-panel";
import { RecoveryPanel } from "@/features/insights/recovery-panel";
import { RulesPanel } from "@/features/insights/rules-panel";
import { SharesPanel } from "@/features/insights/shares-panel";
import { AnalysisNav } from "@/features/navigation/sections";

const tabs = [
 ["budget","Vooruitblik",""],["prijzen","Prijzen",""],
 ["potjes","Spaarpotjes","planning"],["delen","Gedeelde kosten","planning"],
 ["regels","Automatische labels bij bankimport","profile"],["herstel","Prullenbak en imports","profile"]
] as const;
type Props = {
  searchParams: Promise<{ tab?: string; result?: string; page?: string }>;
};
export default function Insights(props: Props) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:space-y-6 sm:p-6">

      <Suspense fallback={<PageLoader label="Inzichten laden" />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
const messages = new Map([
  ["paid", "Er is al een terugbetaling geboekt. De verdeling blijft behouden."],
  ["invalid", "Controleer je invoer."],
  ["ok", "Opgeslagen."],
  ["failed", "Opslaan mislukt."],
  [
    "conflict",
    "De gegevens zijn gewijzigd of de rekening is niet beschikbaar. Er is niets aangepast.",
  ],
  ["undone", "Import teruggedraaid. Nieuwe boekingen staan in de prullenbak."],
  ["restored", "Boekingen hersteld."],
]);
async function Content({ searchParams }: Props) {
  const { tab, result, page } = await searchParams;
  const [key,title,parent]=tabs.find(([v])=>v===tab)??tabs[0];
  return (
    <>
      {parent?<PageHeading title={title} backHref={"/protected/"+parent} backLabel="Terug"/>:<><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Inzichten</h1><AnalysisNav active={key}/></>}
      {result && messages.has(result) && (
        <p className="rounded-xl border bg-card p-3" role="status">
          {messages.get(result)}
        </p>
      )}
      <Suspense key={key} fallback={<PageLoader label="Details laden" />}>
        <Panel
          tab={key}
          page={Math.max(1, Math.min(10000, parseInt(page || "1", 10) || 1))}
        />
      </Suspense>
    </>
  );
}

function Panel({ tab, page }: { tab: string; page: number }) {
  switch (tab) {
    case "herstel": return <RecoveryPanel page={page} />;
    case "regels": return <RulesPanel />;
    case "potjes": return <PotsPanel />;
    case "prijzen": return <PricesPanel />;
    case "delen": return <SharesPanel />;
    default: return <BudgetPanel />;
  }
}
