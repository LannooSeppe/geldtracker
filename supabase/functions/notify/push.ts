// Web push without a library: encryption from RFC 8291 and the sender signature from RFC 8292.
export type Device = { endpoint: string; p256dh: string; auth: string };
export type Keys = { publicKey: string; privateJwk: JsonWebKey };
type Bytes = Uint8Array<ArrayBuffer>;

const text = (value: string) => new TextEncoder().encode(value) as Bytes;
export function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decode(value: string): Bytes {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}
function join(...parts: Uint8Array[]): Bytes {
  const all = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) { all.set(part, offset); offset += part.length; }
  return all;
}
const curve = { name: "ECDH", namedCurve: "P-256" };
const signing = { name: "ECDSA", namedCurve: "P-256" };

async function derive(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

export async function encrypt(device: Device, message: string): Promise<Bytes> {
  const receiver = decode(device.p256dh);
  const pair = await crypto.subtle.generateKey(curve, true, ["deriveBits"]);
  const sender = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const other = await crypto.subtle.importKey("raw", receiver, curve, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: other }, pair.privateKey, 256));
  const secret = await derive(shared, decode(device.auth), join(text("WebPush: info\0"), receiver, sender), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(secret, salt, text("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await derive(secret, salt, text("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, join(text(message), new Uint8Array([2])));
  return join(salt, new Uint8Array([0, 0, 16, 0, sender.length]), sender, new Uint8Array(body));
}

export async function createKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey(signing, true, ["sign", "verify"]);
  return {
    publicKey: encode(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
    privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

export async function authorization(endpoint: string, keys: Keys, contact: string, now = Date.now()) {
  const part = (value: unknown) => encode(text(JSON.stringify(value)));
  const unsigned = part({ typ: "JWT", alg: "ES256" }) + "." +
    part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact });
  const key = await crypto.subtle.importKey("jwk", keys.privateJwk, signing, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(unsigned)));
  return `vapid t=${unsigned}.${encode(signature)}, k=${keys.publicKey}`;
}

// Only the push services of real browsers, so a made-up address is never called.
const services = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
export function allowedEndpoint(endpoint: string) {
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    return protocol === "https:" && !port && services.some((host) => hostname === host || hostname.endsWith("." + host));
  } catch {
    return false;
  }
}

export async function send(device: Device, message: string, keys: Keys, contact: string): Promise<"sent" | "gone" | "failed"> {
  if (!allowedEndpoint(device.endpoint)) return "gone";
  try {
    const response = await fetch(device.endpoint, {
      method: "POST", redirect: "error", body: await encrypt(device, message), signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: await authorization(device.endpoint, keys, contact),
        "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "normal",
      },
    });
    await response.body?.cancel();
    if (response.ok) return "sent";
    console.error("Melding versturen", response.status);
    return response.status === 404 || response.status === 410 ? "gone" : "failed";
  } catch (error) {
    console.error("Melding versturen", error instanceof Error ? error.name : "fout");
    return "failed";
  }
}
