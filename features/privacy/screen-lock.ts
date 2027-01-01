// Helpers for the local screen lock. The lock is visual only, Supabase still guards the data.
export const bytes = () => crypto.getRandomValues(new Uint8Array(32));
export const encode = (value: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(value)));
export async function digest(pin: string, salt: string) {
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
export const button =
  "min-h-11 rounded-xl border px-3 text-sm font-medium hover:bg-accent";
export const field = "block mt-1 min-h-11 w-full rounded-xl border bg-background px-3";
export const keyFor = (id: string) => "gt.screen." + id;
export type Guard = { salt: string; hash: string; credential?: string };
export function guard(id: string): Guard | null {
  try {
    return JSON.parse(localStorage.getItem(keyFor(id)) || "null");
  } catch {
    return null;
  }
}
export function save(id: string, value: Guard | null) {
  if (value) localStorage.setItem(keyFor(id), JSON.stringify(value));
  else localStorage.removeItem(keyFor(id));
  window.dispatchEvent(new Event("gt-settings"));
}
