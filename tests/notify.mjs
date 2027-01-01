import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { allowedEndpoint, authorization, createKeys, decode, encrypt } from "../supabase/functions/notify/push.ts";
import { dailyMessages } from "../supabase/functions/notify/messages.ts";

test("a phone can read the encrypted message", async () => {
  // The receiving side, written with other building blocks than the sender.
  const phone = crypto.createECDH("prime256v1");
  const publicKey = phone.generateKeys(), auth = crypto.randomBytes(16);
  const message = "Budget Café is bijna op, nog € 12,50";
  const data = Buffer.from(await encrypt({ endpoint: "", p256dh: publicKey.toString("base64url"), auth: auth.toString("base64url") }, message));
  const salt = data.subarray(0, 16), length = data[20], sender = data.subarray(21, 21 + length), body = data.subarray(21 + length);
  assert.equal(data.readUInt32BE(16), 4096);
  const mac = (key, ...parts) => crypto.createHmac("sha256", key).update(Buffer.concat(parts.map((p) => Buffer.from(p)))).digest();
  const secret = mac(mac(auth, phone.computeSecret(sender)), "WebPush: info\0", publicKey, sender, [1]);
  const prk = mac(salt, secret);
  const key = mac(prk, "Content-Encoding: aes128gcm\0", [1]).subarray(0, 16);
  const nonce = mac(prk, "Content-Encoding: nonce\0", [1]).subarray(0, 12);
  const open = crypto.createDecipheriv("aes-128-gcm", key, nonce);
  open.setAuthTag(body.subarray(-16));
  const plain = Buffer.concat([open.update(body.subarray(0, -16)), open.final()]);
  assert.equal(plain.at(-1), 2);
  assert.equal(plain.subarray(0, -1).toString(), message);
});
test("the sender signature is valid", async () => {
  const keys = await createKeys();
  const header = await authorization("https://fcm.googleapis.com/fcm/send/abc", keys, "https://example.test");
  const [, token, publicKey] = /^vapid t=(.+), k=(.+)$/.exec(header);
  const [head, claims, signature] = token.split(".");
  const point = Buffer.from(decode(publicKey));
  const key = crypto.createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") } });
  assert.ok(crypto.verify("sha256", Buffer.from(head + "." + claims), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));
  assert.equal(JSON.parse(Buffer.from(claims, "base64url")).aud, "https://fcm.googleapis.com");
});
test("only real push services are called", () => {
  for (const good of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/x", "https://wns2-par02p.notify.windows.com/x"]) assert.ok(allowedEndpoint(good));
  for (const bad of ["https://example.com", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.test/x", "https://evilpush.apple.com/", "https://fcm.googleapis.com:8443/x", "nee"]) assert.ok(!allowedEndpoint(bad), bad);
});
test("messages of today", () => {
  const list = dailyMessages({
    today: "2027-01-31",
    targets: [["Eten", 10000], ["Auto", 5000], ["Kleding", 1000], ["Cadeau", 1000]].map(([category, amount_cents]) => ({ month: "2026-12-01", category, amount_cents, savings_paused: false })),
    expenses: [["Eten", 8000], ["Auto", 6000], ["Kleding", 799], ["Cadeau", 1000]].map(([category, amount_cents]) => ({ category, amount_cents, receipt_items: null })),
    fixed: [
      { id: "a", description: "Huur", amount_cents: 70000, starts_on: "2026-01-01", due_day: 1, period: "month" },
      { id: "b", description: "Verzekering", amount_cents: 20000, starts_on: "2025-02-01", due_day: 1, period: "year" },
      { id: "c", description: "Later", amount_cents: 100, starts_on: "2026-01-01", due_day: 2, period: "month" }],
    repayments: [{ id: "d", recipient: "Robbe", amount_cents: 500, due_on: "2027-02-01" }],
  });
  assert.deepEqual(list.map(({ key }) => key), ["budget:2027-01:over:Auto", "budget:2027-01:near:Cadeau", "budget:2027-01:near:Eten",
    "payment:a:2027-02-01", "payment:b:2027-02-01", "payment:d:2027-02-01"]);
  assert.match(list[0].body, /10,00 te veel/);
  assert.equal(list[1].title, "Budget Cadeau is op");
});
