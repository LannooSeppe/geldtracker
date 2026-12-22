import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bankDate,
  displayDate,
} from "../app/protected/bank-import/bank-date.ts";

test("Belgische volgorde en lopend jaar", () => {
  for (const year of ["2026", "2027"]) {
    const today = year + "-12-22";
    assert.equal(bankDate("21/12", today), year + "-12-21");
    assert.equal(displayDate(bankDate("03/04", today)), "03/04/" + year);
    assert.equal(bankDate("1.2", today), year + "-02-01");
  }
});
test("expliciet jaar, schrikkeldag en ongeldige datum", () => {
  const today = "2026-01-01";
  assert.equal(bankDate("21/12/2025", today), "2025-12-21");
  assert.equal(bankDate("21-12-25", today), "2025-12-21");
  assert.equal(bankDate("2025-12-21", today), "2025-12-21");
  assert.equal(bankDate("29/02/2024", today), "2024-02-29");
  for (const invalid of ["29/02", "31/04", "12/21", "", null])
    assert.equal(bankDate(invalid, today), null);
});
test("jaarwisseling zonder stil terugschuiven", () => {
  assert.equal(bankDate("31/12", "2027-01-01"), "2027-12-31");
  assert.equal(bankDate("gisteren", "2027-01-01"), "2026-12-31");
});
