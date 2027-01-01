"use client";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const bytes = () => crypto.getRandomValues(new Uint8Array(32));
const encode = (value: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(value)));
async function digest(pin: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return encode(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: new TextEncoder().encode(salt),
        hash: "SHA-256",
        iterations: 600000,
      },
      key,
      256,
    ),
  );
}
const button =
  "min-h-11 rounded-xl border px-3 text-sm font-medium hover:bg-accent";
const field = "block mt-1 min-h-11 w-full rounded-xl border bg-background px-3";
const keyFor = (id: string) => "gt.screen." + id;
type Guard = { salt: string; hash: string; credential?: string };
function guard(id: string): Guard | null {
  try {
    return JSON.parse(localStorage.getItem(keyFor(id)) || "null");
  } catch {
    return null;
  }
}
function save(id: string, value: Guard | null) {
  if (value) localStorage.setItem(keyFor(id), JSON.stringify(value));
  else localStorage.removeItem(keyFor(id));
  window.dispatchEvent(new Event("gt-settings"));
}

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
            const { error } = await createClient().auth.signOut({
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

export function Device({ id }: { id: string }) {
  const [masked, mask] = useState(false),
    [locked, lock] = useState<Guard | null>(null),
    [info, tell] = useState(""),
    [offline, setOffline] = useState(false);
  const popup = useRef<HTMLDialogElement>(null),
    failed = useRef(0),
    pause = useRef(0);
  const router = useRouter();
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const network = () => setOffline(!navigator.onLine);
    const controller = new AbortController(),
      { signal } = controller;
    network();
    window.addEventListener("offline", network, { signal });
    window.addEventListener("online", network, { signal });
    try {
      mask(localStorage.getItem("gt.mask") === "1");
    } catch {}
    let timer = 0,
      deadline = 0,
      active = guard(id);
    function engage() {
      if (!active) return;
      lock(active);
      popup.current?.showModal();
    }
    function touch() {
      if (!active || popup.current?.open) return;
      if (deadline && Date.now() >= deadline) {
        engage();
        return;
      }
      clearTimeout(timer);
      deadline = Date.now() + 120000;
      timer = window.setTimeout(engage, 120000);
    }
    function update() {
      clearTimeout(timer);
      active = guard(id);
      deadline = 0;
      touch();
    }
    window.addEventListener("gt-settings", update, { signal });
    window.addEventListener(
      "storage",
      (e) => {
        if (e.key === keyFor(id)) {
          update();
          if (active) engage();
        }
      },
      { signal },
    );
    window.addEventListener("gt-lock", engage, { signal });
    window.addEventListener(
      "pageshow",
      (e) => {
        if (e.persisted) engage();
      },
      { signal },
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden && deadline && Date.now() >= deadline) engage();
      },
      { signal },
    );
    for (const type of ["pointerdown", "keydown", "scroll"])
      window.addEventListener(type, touch, { signal, passive: true });
    engage();
    let start:
      { x: number; y: number; row: Element | null; top: boolean } | undefined;
    window.addEventListener(
      "touchstart",
      (e) => {
        const t = e.touches[0];
        start = undefined;
        if (
          e.touches.length !== 1 ||
          popup.current?.open ||
          !(e.target instanceof Element) ||
          e.target.closest("dialog,input,textarea,button,select,a")
        )
          return;
        start = {
          x: t.clientX,
          y: t.clientY,
          row: e.target.closest("[data-swipe]"),
          top: window.scrollY === 0,
        };
      },
      { passive: true, signal },
    );
    window.addEventListener(
      "touchend",
      (e) => {
        if (!start) return;
        const t = e.changedTouches[0],
          x = t.clientX - start.x,
          y = t.clientY - start.y;
        if (start.row && x < -85 && Math.abs(y) < 35)
          start.row
            .querySelector<HTMLAnchorElement>("a[href$='/edit']")
            ?.click();
        if (
          start.top &&
          y > 115 &&
          Math.abs(x) < 40 &&
          navigator.onLine &&
          !document.querySelector("main input:focus")
        )
          router.refresh();
        start = undefined;
      },
      { passive: true, signal },
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, router]);
  useEffect(() => {
    if (!masked) return;
    const mark = (node: Node) => {
      if (node.nodeType === 3 && node.textContent?.includes("€"))
        node.parentElement?.setAttribute("data-money", "");
      else if (node instanceof Element) {
        const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) mark(walk.currentNode);
      }
    };
    mark(document.body);
    const observer = new MutationObserver((records) =>
      records.forEach((r) =>
        r.type === "characterData"
          ? mark(r.target)
          : r.addedNodes.forEach(mark),
      ),
    );
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    document.body.classList.add("gt-private");
    return () => {
      observer.disconnect();
      document.body.classList.remove("gt-private");
    };
  }, [masked]);
  function unlock() {
    popup.current?.close();
    lock(null);
    tell("");
    failed.current = 0;
    window.dispatchEvent(new Event("gt-settings"));
  }
  return (
    <>
      <button
        className="grid size-11 shrink-0 place-items-center rounded-xl border hover:bg-accent"
        aria-label={masked ? "Bedragen tonen" : "Bedragen verbergen"}
        aria-pressed={masked}
        onClick={() => {
          mask(!masked);
          try {
            localStorage.setItem("gt.mask", masked ? "0" : "1");
          } catch {}
        }}
      >
        {masked ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
      {offline && (
        <a
          href="/offline.html"
          className="fixed inset-x-3 top-2 z-50 mx-auto max-w-sm rounded-xl bg-primary p-3 text-center text-sm font-semibold text-primary-foreground"
        >
          Geen verbinding · Offline boeken →
        </a>
      )}
      <dialog
        ref={popup}
        onCancel={(e) => e.preventDefault()}
        aria-label="Scherm vergrendeld"
        className="m-auto w-[min(90vw,24rem)] rounded-3xl border bg-card p-6 text-foreground backdrop:bg-background"
      >
        <LockKeyhole className="mb-3 text-primary" />
        <h2 className="text-xl font-bold">Geldtracker vergrendeld</h2>
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!locked) return;
            const form = e.currentTarget,
              pin = String(new FormData(form).get("code"));
            form.reset();
            if (Date.now() < pause.current)
              return tell("Wacht even en probeer opnieuw.");
            if ((await digest(pin, locked.salt)) === locked.hash)
              return unlock();
            if (++failed.current >= 5) pause.current = Date.now() + 30000;
            tell("Onjuiste schermcode.");
          }}
        >
          <label>
            Schermcode
            <input
              type="password"
              autoComplete="off"
              inputMode="numeric"
              required
              name="code"
              maxLength={6}
              className={field}
            />
          </label>
          <button className={button}>Ontgrendelen</button>
        </form>
        {locked?.credential && (
          <button
            className={button + " mt-3"}
            onClick={async () => {
              try {
                const credential = (await navigator.credentials.get({
                  publicKey: {
                    challenge: bytes(),
                    userVerification: "required",
                    allowCredentials: [
                      {
                        type: "public-key",
                        id: Uint8Array.from(atob(locked.credential!), (c) =>
                          c.charCodeAt(0),
                        ),
                      },
                    ],
                    timeout: 60000,
                  },
                })) as PublicKeyCredential | null;
                if (
                  credential &&
                  encode(credential.rawId) === locked.credential
                )
                  unlock();
              } catch {
                tell("Gebruik je schermcode.");
              }
            }}
          >
            Via dit toestel
          </button>
        )}
        <p role="status" className="mt-2 text-sm">
          {info}
        </p>
        <button
          className="mt-4 underline"
          onClick={async () => {
            if (
              !confirm(
                "Schermcode vergeten? Log uit op dit toestel en meld je opnieuw aan.",
              )
            )
              return;
            const { error } = await createClient().auth.signOut({
              scope: "local",
            });
            if (!error) {
              save(id, null);
              location.replace("/auth/login");
            } else tell("Uitloggen mislukt.");
          }}
        >
          Code vergeten en uitloggen
        </button>
      </dialog>
    </>
  );
}
