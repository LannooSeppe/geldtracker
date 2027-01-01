import { test } from "node:test";
import assert from "node:assert/strict";
import { findAccount, inspect, prepare, similarity } from "../features/bank-import/match.ts";

const row = {
  source: 1,
  date: "2026-12-01",
  description: "Café",
  category: "Ander",
  cents: -500,
  ref: null,
  status: "booked",
  internal: false,
};
const booked = { ...row, id: "1", category: "Horeca", receipt: true };
const ctx = { accounts: [], history: [booked], labels: [], fixed: [] };
test("twee dezelfde aankopen verbruiken maar één bestaande bon", () => {
  const rows = prepare([row, row], ctx);
  assert.equal(inspect(rows[0], rows, ctx).hit.id, "1");
  assert.equal(inspect(rows[1], rows, ctx).hit, undefined);
  assert.deepEqual(rows.map((r) => r.choice), ["link:1", ""]);
  assert.equal(rows[1].category, "Horeca");
});
test("reservering, vreemde munt, twijfel en interne transfers niet automatisch toevoegen", () => {
  const rows = prepare(
    [
      row,
      ...["pending", "foreign", "uncertain"].map((status) => ({
        ...row,
        status,
      })),
      { ...row, description: "Spaarrekening" },
    ],
    { ...ctx, history: [] },
  );
  assert.deepEqual(rows.map((r) => r.choice), ["", "", "", "", ""]);
});
test("ongedekte regel na een bekende regel en persoonlijke labels", () => {
  const rows = prepare(
    [row, { ...row, description: "Cafe", date: "2026-11-18" }],
    ctx,
  );
  assert.equal(rows[1].choice, "add");
  assert.equal(rows[1].category, "Horeca");
});
test("andere bankreferentie bij hetzelfde bedrag, hergebruik en reeds gekoppeld", () => {
  const data = { ...ctx, history: [{ ...booked, ref: "ABC" }] };
  const rows = prepare(
    ["ABC", "DEF", "DEF"].map((ref) => ({ ...row, ref })),
    data,
  );
  assert.ok(inspect(rows[0], rows, data).blocked);
  assert.equal(inspect(rows[1], rows, data).candidates.length, 0);
  assert.ok(inspect(rows[2], rows, data).blocked);
});
test("andere rekeningzijde, vaste kost en bon op naburige dag", () => {
  const data = {
    ...ctx,
    history: [
      booked,
      {
        ...booked,
        id: "9",
        description: "Interne overschrijving",
        cents: 10000,
        transfer: true,
      },
    ],
    fixed: [{ description: "Huur", amount_cents: 90000, category: "Wonen" }],
  };
  const rows = prepare(
    [
      { ...row, cents: 10000 },
      { ...row, cents: -90000 },
      { ...row, date: "2026-12-03" },
    ],
    data,
  );
  assert.deepEqual(
    rows.map((r) => inspect(r, rows, data).reason),
    ["Mogelijke overschrijving", "Mogelijke vaste kost", "Waarschijnlijk al geboekt"],
  );
});
const empty = { ...ctx, history: [] };
const reasons = (rows, data) => rows.map((r) => inspect(r, rows, data).reason);
test("dezelfde regel op twee beelden telt één keer, ook met andere spelling", () => {
  const rows = prepare([row, { ...row, source: 2, description: "Caf" }], empty);
  assert.deepEqual(rows.map((r) => r.choice), ["add", ""]);
  assert.deepEqual(reasons(rows, empty), ["Nieuw", "Staat al op beeld 1"]);
});
test("twee gelijke betalingen op één beeld blijven twee betalingen", () => {
  const rows = prepare([row, { ...row, source: 2 }, { ...row, source: 2 }], empty);
  assert.equal(reasons(rows, empty).filter((r) => r.startsWith("Staat al")).length, 1);
});
test("zelfde bedrag en dag met een andere naam op een tweede beeld vraagt controle", () => {
  const rows = prepare([row, { ...row, source: 2, description: "Bakker" }], empty);
  assert.deepEqual(rows.map((r) => r.choice), ["add", ""]);
  assert.equal(reasons(rows, empty)[1], "Mogelijke overlap");
});
test("banknamen met extra woorden herkennen, verschillende winkels niet", () => {
  assert.ok(similarity("Betaling Bancontact COLRUYT 3812 Gent", "Colruyt") >= 0.6);
  assert.ok(similarity("Albert Heyn 3100", "Albert Heijn") >= 0.6);
  assert.ok(similarity("Colruyt Gent", "Delhaize Gent") < 0.6);
  assert.ok(similarity("Spotify", "Netflix") < 0.6);
  assert.equal(similarity("", "Colruyt"), 0);
});
test("een boeking gaat naar de best passende dag, de andere dag blijft nieuw", () => {
  const rows = prepare([{ ...row, date: "2026-12-02" }, row], ctx);
  assert.deepEqual(reasons(rows, ctx), ["Nieuw", "Al geboekt"]);
});
test("een vaste kost met een andere naam en een eigen overschrijving herkennen", () => {
  const data = { ...ctx, history: [
    { ...booked, id: "2", description: "Huur", cents: -90000, fixed: true, receipt: false },
    { ...booked, id: "3", description: "Interne overschrijving", cents: 10000, transfer: true, receipt: false },
  ] };
  const rows = prepare([
    { ...row, cents: -90000, description: "Immo Janssens", date: "2026-12-02" },
    { ...row, cents: 10000, description: "Spaarrekening" },
  ], data);
  assert.deepEqual(rows.map((r) => r.choice), ["link:2", "link:3"]);
});
test("een eerder gekoppelde banknaam leert de winkel kennen", () => {
  const data = { ...ctx, history: [
    { ...booked, id: "4", date: "2026-11-01", cents: -700, alias: "SumUp 88", description: "Frituur" },
    { ...booked, id: "5", description: "Frituur" },
  ] };
  const rows = prepare([{ ...row, description: "SumUp 88" }], data);
  assert.equal(rows[0].choice, "link:5");
});
test("saldo alleen koppelen aan één duidelijke rekening", () => {
  const own = [
    { id: "a", name: "Dagelijks", type: "checking", digits: "1234" },
    { id: "b", name: "Sparen", type: "savings" },
    { id: "c", name: "Sparen", type: "checking" },
  ];
  const found = { name: "Spaarrekening", kind: "savings", digits: null, cents: 1 };
  assert.equal(findAccount({ ...found, digits: "1234" }, own).id, "a");
  assert.equal(findAccount({ ...found, name: "sparen" }, own).id, "b");
  assert.equal(findAccount({ ...found, name: "Sparen", kind: "unknown" }, own), undefined);
  assert.equal(findAccount({ ...found, name: "Vakantie" }, own), undefined);
});
