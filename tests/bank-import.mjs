import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect, prepare } from "../app/protected/bank-import/match.ts";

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
  assert.ok(rows.every((r) => !r.choice));
  assert.equal(rows[1].category, "Horeca");
});
test("overlap, reservering, vreemde munt, twijfel en interne transfers niet automatisch toevoegen", () => {
  const rows = prepare(
    [
      row,
      { ...row, source: 2 },
      ...["pending", "foreign", "uncertain"].map((status) => ({
        ...row,
        status,
      })),
      { ...row, description: "Spaarrekening" },
    ],
    { ...ctx, history: [] },
  );
  assert.ok(rows.every((r) => !r.choice));
  assert.equal(
    inspect(rows[0], rows, { ...ctx, history: [] }).reason,
    "Mogelijke overlap",
  );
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
    ["Mogelijke overschrijving", "Mogelijke vaste kost", "Mogelijke bon"],
  );
});
test("afwijkende spelling door een andere uitsnede vraagt controle", () => {
  const rows = prepare([row, { ...row, source: 2, description: "Caf" }], {
    ...ctx,
    history: [],
  });
  assert.ok(rows.every((r) => !r.choice));
});
