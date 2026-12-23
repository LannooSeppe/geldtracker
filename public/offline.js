"use strict";
const el = (id) => document.getElementById(id);
const say = (text) => (el("status").textContent = text);
let db,
  meta,
  key,
  profile,
  sending = false,
  timeout;
const encode = new TextEncoder();
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
async function derive(secret, salt) {
  const base = await crypto.subtle.importKey(
    "raw",
    encode.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(value, id) {
  const iv = random(12);
  return {
    id,
    iv,
    box: await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encode.encode(id) },
      key,
      encode.encode(JSON.stringify(value)),
    ),
  };
}
async function read(row) {
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: row.iv, additionalData: encode.encode(row.id) },
    key,
    row.box,
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
function store(method, ...args) {
  return new Promise((ok, fail) => {
    const tx = db.transaction("queue", "readwrite"),
      req = tx.objectStore("queue")[method](...args);
    tx.oncomplete = () => ok(req.result);
    tx.onabort = () => fail(tx.error);
  });
}
async function session() {
  const r = await fetch("/api/outbox", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error();
  const data = await r.json();
  if (!data.owner || !data.accounts?.length) throw Error();
  return data;
}
function resetTimer() {
  clearTimeout(timeout);
  if (profile) timeout = setTimeout(() => location.reload(), 120000);
}
function network() {
  el("network").textContent = navigator.onLine ? "Online" : "Offline";
}
function dateToday() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Brussels",
  }).format(new Date());
}
async function start() {
  network();
  if (!crypto.subtle || !("serviceWorker" in navigator)) throw Error();
  if (!navigator.serviceWorker.controller)
    await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  db = await new Promise((ok, fail) => {
    const req = indexedDB.open("geldtracker-local", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("queue", { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = fail;
  });
  meta = await store("get", "vault");
  el("repeat").hidden = !!meta;
  el("unlock").hidden = false;
  el("openVault").textContent = meta
    ? "Ontgrendelen"
    : "Offline boeken activeren";
  say(
    meta
      ? "Ontgrendel om te boeken of te synchroniseren."
      : "Activeer dit één keer online terwijl je ingelogd bent. Kies een aparte wachtzin voor dit toestel.",
  );
}
el("unlock").onsubmit = async (e) => {
  e.preventDefault();
  if (!meta && el("pass").value !== el("again").value)
    return say("De wachtzinnen verschillen.");
  el("openVault").disabled = true;
  try {
    const salt = meta?.salt || random(16);
    key = await derive(el("pass").value, salt);
    if (!meta) {
      const fresh = await session();
      const record = { ...(await seal(fresh, "vault")), salt };
      await store("add", record);
      meta = record;
    }
    profile = await read(meta);
    if (navigator.onLine) {
      try {
        const live = await session();
        if (live.owner === profile.owner) {
          const record = { ...(await seal(live, "vault")), salt };
          await store("put", record);
          meta = record;
          profile = live;
        }
      } catch {
        /* The encrypted backup remains available during an outage. */
      }
    }
    el("unlock").reset();
    el("unlock").hidden = true;
    el("active").hidden = false;
    resetTimer();
    for (const a of profile.accounts)
      el("account").add(new Option(a.name, a.id));
    el("day").value = dateToday();
    say("Klaar om te boeken.");
    await draw();
    await sync();
  } catch {
    say(
      profile
        ? "De wachtrij kon niet volledig worden gelezen."
        : meta
          ? "Ontgrendelen mislukt. Controleer je wachtzin."
          : "Log online in, maak een rekening aan en controleer je browseropslag.",
    );
  } finally {
    el("openVault").disabled = false;
  }
};
async function draw() {
  const rows = (await store("getAll")).filter((x) => x.id !== "vault");
  el("count").textContent = rows.length + " in de wachtrij";
  el("items").replaceChildren();
  el("forget").disabled = !!rows.length;
  el("retry").hidden = !rows.length;
  for (const row of rows) {
    const v = await read(row),
      card = document.createElement("article");
    card.textContent = [
      v.description || v.category,
      v.day,
      profile.accounts.find((a) => a.id === v.account)?.name,
      "€ " + (v.cents / 100).toFixed(2),
      v.photo ? "Met foto" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const cancel = document.createElement("button");
    cancel.className = "link";
    cancel.textContent = "Lokaal verwijderen";
    cancel.onclick = async () => {
      if (
        !sending &&
        confirm(
          "Deze lokale kopie wissen? Controleer bij twijfel eerst online of de uitgave al geboekt is.",
        )
      ) {
        await store("delete", row.id);
        await draw();
      }
    };
    card.append(cancel);
    el("items").append(card);
  }
}
async function sync() {
  if (!profile || sending || !navigator.onLine) return;
  sending = true;
  el("retry").disabled = true;
  try {
    const rows = (await store("getAll")).filter((x) => x.id !== "vault");
    if (!rows.length) return;
    const s = await session();
    if (s.owner !== profile.owner)
      return say("Log in met het oorspronkelijke account. Niets verzonden.");
    for (const row of rows) {
      const v = await read(row),
        body = new FormData();
      for (const [k, val] of Object.entries(v))
        if (k !== "photo") body.set(k, String(val));
      if (v.photo)
        body.set("photo", await (await fetch(v.photo)).blob(), "bon.jpg");
      const r = await fetch("/api/outbox", {
        method: "POST",
        body,
        headers: { "X-Geldtracker": "outbox" },
        redirect: "error",
        signal: AbortSignal.timeout(25000),
      });
      if (r.status === 409)
        return say(
          "De rekening is niet meer actief. Heractiveer ze en probeer opnieuw.",
        );
      if (!r.ok || (await r.json()).token !== row.id) throw Error();
      await store("delete", row.id);
      await draw();
    }
    say("Verzonden en geboekt.");
  } catch {
    say(
      "Niet alles verzonden. Controleer je login, verbinding en database-update. Je resterende uitgaven blijven bewaard.",
    );
  } finally {
    sending = false;
    el("retry").disabled = false;
  }
}
async function photoData(file) {
  if (!file) return "";
  if (
    file.size > 20971520 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const bitmap = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = canvas.toDataURL("image/jpeg", 0.82);
  if (result.length > 4194304 || !result.startsWith("data:image/jpeg"))
    throw Error();
  return result;
}
el("expense").onsubmit = async (e) => {
  e.preventDefault();
  const button = e.target.querySelector("button");
  if (button.disabled || sending)
    return say("Wacht even tot de synchronisatie klaar is.");
  const cents = Math.round(Number(el("amount").value.replace(",", ".")) * 100),
    category = el("category").value.trim();
  if (cents < 1 || !category || el("day").value.length !== 10)
    return say("Controleer bedrag, datum en label.");
  button.disabled = true;
  try {
    const token = crypto.randomUUID();
    const v = {
      owner: profile.owner,
      token,
      account: el("account").value,
      cents,
      category,
      day: el("day").value,
      description: el("description").value.trim(),
      photo: await photoData(el("photo").files[0]),
    };
    await store("add", await seal(v, token));
    el("amount").value = el("description").value = el("photo").value = "";
    say("Versleuteld bewaard op dit toestel.");
    await draw();
    await sync();
  } catch {
    say(
      "Controleer je wachtrij, vrije ruimte en foto (JPG, PNG of WebP tot 20 MB).",
    );
  } finally {
    button.disabled = false;
  }
};
el("retry").onclick = sync;
el("lock").onclick = () => location.reload();
el("forget").onclick = async () => {
  if (!confirm("Lokale wachtzin en rekeninglijst verwijderen?")) return;
  const tx = db.transaction("queue", "readwrite"),
    queue = tx.objectStore("queue"),
    count = queue.count();
  count.onsuccess = () => {
    if (count.result === 1) queue.delete("vault");
  };
  tx.oncomplete = () => location.reload();
};
window.addEventListener("online", () => {
  network();
  sync();
});
window.addEventListener("offline", network);
for (const event of ["pointerdown", "keydown"])
  window.addEventListener(event, resetTimer);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
start().catch(() =>
  say(
    "Offline boeken vereist HTTPS en lokale opslag. Open dit scherm eerst online.",
  ),
);
