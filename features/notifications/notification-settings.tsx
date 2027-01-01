"use client";

import { Bell, BellOff, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { notificationKey, readDevice, removeDevice, saveDevice, sendTest } from "./actions";

type Choice = { budgets: boolean; payments: boolean };
type State = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium hover:bg-accent disabled:opacity-50";
const options: { key: keyof Choice; title: string; text: string }[] = [
  { key: "budgets", title: "Budget bijna op", text: "Als je 80% van een budget hebt gebruikt, en als je erover gaat." },
  { key: "payments", title: "Betaling op komst", text: "De dag voor een vaste kost of een terugbetaling." },
];

async function currentDevice() {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.pushManager.getSubscription() ?? null;
}

async function store(subscription: PushSubscription, choice: Choice) {
  const { endpoint, keys } = subscription.toJSON();
  return saveDevice({ endpoint, p256dh: keys?.p256dh, auth: keys?.auth, ...choice });
}

export function NotificationSettings() {
  const [state, setState] = useState<State>("loading");
  const [choice, setChoice] = useState<Choice>({ budgets: true, payments: true });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function check() {
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
        return apple && !window.matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
      if (Notification.permission === "denied") return "blocked";
      const device = await currentDevice();
      const saved = device && await readDevice(device.endpoint);
      if (saved && active) setChoice({ budgets: saved.budgets, payments: saved.payments });
      return saved ? "on" : "off";
    }
    check().catch(() => "off" as const).then((next) => { if (active) setState(next); });
    return () => { active = false; };
  }, []);

  async function run(task: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await task());
    } catch {
      setMessage("Dat is niet gelukt. Controleer je verbinding en probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  }
  const enable = () => run(async () => {
    // The browser only shows its question right after a tap, so this comes first.
    const permission = await Notification.requestPermission();
    if (permission === "denied") { setState("blocked"); return ""; }
    if (permission !== "granted") return "Je hebt nog geen toestemming gegeven.";
    const key = await notificationKey();
    if (!key) return "Meldingen zijn nu niet beschikbaar. Probeer later opnieuw.";
    await navigator.serviceWorker.register("/sw.js");
    const registration = await navigator.serviceWorker.ready;
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    const device = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    if (!await store(device, choice)) {
      await device.unsubscribe();
      return "De meldingen konden niet worden aangezet. Probeer opnieuw.";
    }
    setState("on");
    return "Meldingen staan aan op dit toestel.";
  });
  const change = (key: keyof Choice) => run(async () => {
    const next = { ...choice, [key]: !choice[key] };
    const device = await currentDevice();
    if (!device || !await store(device, next)) return "Je keuze kon niet worden opgeslagen.";
    setChoice(next);
    return "Keuze opgeslagen.";
  });
  const disable = () => run(async () => {
    const device = await currentDevice();
    if (device) {
      if (!await removeDevice(device.endpoint)) return "De meldingen konden niet worden uitgezet.";
      await device.unsubscribe();
    }
    setState("off");
    return "Meldingen staan uit op dit toestel.";
  });

  return (
    <section className="space-y-4 pb-4">
      <p className="text-sm text-muted-foreground">Elke ochtend kijkt Geldtracker of er iets te melden is. Je zet dit apart aan op elk toestel.</p>
      {state === "loading" && <p role="status" className="text-sm">Even kijken…</p>}
      {state === "unsupported" && <p className="text-sm">Deze browser kan geen meldingen tonen. Probeer het in Chrome, Edge, Firefox of Safari.</p>}
      {state === "install" && (
        <p className="text-sm">Zet Geldtracker eerst op je beginscherm: tik in Safari op Delen en kies Zet op beginscherm. Open de app daarna via dat icoon en kom hier terug.</p>
      )}
      {state === "blocked" && <p className="text-sm">Meldingen zijn geblokkeerd voor deze website. Sta ze toe in de instellingen van je toestel of browser en open deze pagina opnieuw.</p>}
      {state === "off" && (
        <button type="button" disabled={busy} onClick={enable}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
          <Bell aria-hidden="true" size={17} /> {busy ? "Even geduld…" : "Meldingen aanzetten"}
        </button>
      )}
      {state === "on" && (
        <>
          <ul className="divide-y rounded-2xl border">
            {options.map(({ key, title, text }) => (
              <li key={key}>
                <label className="flex cursor-pointer items-center gap-3 p-3">
                  <span className="min-w-0 flex-1 text-sm"><strong className="block">{title}</strong><span className="text-muted-foreground">{text}</span></span>
                  <input type="checkbox" checked={choice[key]} disabled={busy} onChange={() => change(key)} className="size-5 shrink-0 accent-primary" />
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={button}
              onClick={() => run(async () => await sendTest() ? "Testmelding verstuurd." : "De testmelding kon niet worden verstuurd.")}>
              <Send aria-hidden="true" size={16} /> Testmelding sturen
            </button>
            <button type="button" disabled={busy} className={button} onClick={disable}><BellOff aria-hidden="true" size={16} /> Uitzetten</button>
          </div>
        </>
      )}
      <p role="status" className="text-sm">{message}</p>
    </section>
  );
}
