"use client";

import { useEffect, useState } from "react";
import { loadAuth } from "@/lib/supabase/load-auth";
import { button, bytes, digest, encode, field, guard, save } from "./screen-lock";

export function Preferences({ id }: { id: string }) {
  const [active, setActive] = useState(false),
    [info, tell] = useState("");
  const [canUse, setDevice] = useState(false);
  useEffect(() => {
    const change = () => setActive(!!guard(id));
    change();
    window.addEventListener("gt-settings", change);
    if (window.PublicKeyCredential)
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()
        .then(setDevice)
        .catch(() => {});
    return () => window.removeEventListener("gt-settings", change);
  }, [id]);
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Privacy op dit toestel</h2>
      <p className="text-sm text-muted-foreground">
        Het scherm vergrendelt na twee minuten zonder activiteit en bij
        herladen. Dit lokale schermslot helpt tegen meekijken. Je Supabase-login
        blijft actief. Gebruik op een gedeeld toestel altijd Uitloggen.
      </p>
      {active ? (
        <div className="flex flex-wrap gap-2">
          <button
            className={button}
            onClick={() => window.dispatchEvent(new Event("gt-lock"))}
          >
            Nu vergrendelen
          </button>
          {canUse && (
            <button
              className={button}
              onClick={async () => {
                const state = guard(id);
                if (!state) return;
                try {
                  const credential = (await navigator.credentials.create({
                    publicKey: {
                      challenge: bytes(),
                      rp: { name: "Geldtracker" },
                      user: {
                        id: bytes(),
                        name: "Geldtracker",
                        displayName: "Schermslot",
                      },
                      pubKeyCredParams: [
                        { alg: -7, type: "public-key" },
                        { alg: -257, type: "public-key" },
                      ],
                      authenticatorSelection: {
                        authenticatorAttachment: "platform",
                        userVerification: "required",
                        residentKey: "discouraged",
                      },
                      timeout: 60000,
                    },
                  })) as PublicKeyCredential | null;
                  if (credential) {
                    save(id, {
                      ...state,
                      credential: encode(credential.rawId),
                    });
                    tell(
                      "Toestelontgrendeling ingeschakeld. Je pincode blijft beschikbaar.",
                    );
                  }
                } catch {
                  tell("Toestelontgrendeling niet beschikbaar of geannuleerd.");
                }
              }}
            >
              Toestelontgrendeling instellen
            </button>
          )}
          <button
            className={button}
            onClick={() => {
              save(id, null);
              tell("Schermslot uitgeschakeld.");
            }}
          >
            Schermslot uitzetten
          </button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              values = new FormData(form),
              pin = String(values.get("pin"));
            if (pin !== values.get("again"))
              return tell("De codes verschillen.");
            try {
              const salt = crypto.randomUUID();
              save(id, { salt, hash: await digest(pin, salt) });
              form.reset();
              tell("Schermslot actief.");
            } catch {
              tell("Gebruik HTTPS en sta lokale opslag toe.");
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {["pin", "again"].map((name, i) => (
              <label className="text-sm" key={name}>
                {i ? "Herhaal code" : "Nieuwe schermcode (6 cijfers)"}
                <input
                  name={name}
                  type="password"
                  autoComplete="new-password"
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  className={field}
                />
              </label>
            ))}
          </div>
          <button className={button}>Schermslot inschakelen</button>
        </form>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4">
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
