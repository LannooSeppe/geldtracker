"use client";

import { useState } from "react";
import { loadAuth } from "@/lib/supabase/load-auth";

const button = "min-h-11 rounded-xl border px-3 text-sm font-medium hover:bg-accent";

export function Preferences() {
  const [info, tell] = useState("");
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Privacy op dit toestel</h2>
      <p className="text-sm text-muted-foreground">
        Gebruik op een gedeeld toestel altijd Uitloggen. Met het oogje bovenaan
        verberg je je bedragen.
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href="/offline.html"
          className={button + " inline-flex items-center"}
        >
          Offline boeken instellen
        </a>
        <button
          className={button}
          onClick={async () => {
            if (
              !confirm("Andere sessies afmelden? Dit toestel blijft ingelogd.")
            )
              return;
            const { error } = await (await loadAuth()).signOut({
              scope: "others",
            });
            tell(
              error
                ? "Afmelden mislukt."
                : "Andere sessies afgemeld. Bestaande toegangstokens kunnen nog even geldig blijven.",
            );
          }}
        >
          Andere sessies afmelden
        </button>
      </div>
      <details className="rounded-xl border px-3 text-sm">
        <summary className="cursor-pointer py-3 font-medium">
          Mijn gegevens downloaden
        </summary>
        <p>
          De JSON-export bevat persoonlijke gegevens, transacties, budgetten en
          herstelgegevens. Foto’s en lokale offlineboekingen zijn uitgesloten.
          Bewaar het bestand privé.
        </p>
        <div className="my-3 flex flex-wrap gap-2">
          <a
            download
            className={button + " inline-flex items-center"}
            href="/api/personal-export"
          >
            Persoonlijke gegevens (JSON)
          </a>
          <a
            download
            className={button + " inline-flex items-center"}
            href="/api/transactions/export"
          >
            Transacties (CSV)
          </a>
        </div>
      </details>
      <p role="status" className="text-sm">
        {info}
      </p>
    </section>
  );
}
