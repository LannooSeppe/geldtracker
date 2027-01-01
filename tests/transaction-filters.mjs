import test from "node:test";
import assert from "node:assert/strict";
import { amountStops, nearestStop } from "../features/transactions/amount-range.ts";

test("schuifbalk geeft kleine bedragen meer plaats en haalt het hoogste bedrag", () => {
  for (const highest of [0, 50, 1999, 82774, 827738, 99999999]) {
    const stops = amountStops(highest);
    assert.equal(stops[0], 0);
    assert.ok(stops.at(-1) >= highest);
    assert.ok(stops.length >= 2 && stops.length < 120);
    assert.ok(stops.every((stop, i) => !i || stop > stops[i - 1]));
  }
  const stops = amountStops(827738);
  assert.ok(stops.indexOf(10000) > stops.length / 3);
});
test("een getypt bedrag zet de knop op de dichtste stap", () => {
  const stops = amountStops(827738);
  assert.equal(stops[nearestStop(stops, 4750)], 4500);
  assert.equal(nearestStop(stops, 99999999), stops.length - 1);
});
