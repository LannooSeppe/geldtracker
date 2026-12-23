import assert from "node:assert/strict";
import { period, perDay, offset } from "../app/protected/insights/maths.ts";
assert.deepEqual(period("2026-12-31", 31), {
  start: "2026-12-31",
  end: "2027-01-31",
  days: 31,
  elapsed: 1,
  actual: null,
});
assert.equal(period("2028-02-01", 31).end, "2028-02-29");
assert.equal(period("2026-12-24", 25, "2026-12-23").end, "2027-01-25");
assert.equal(period("2026-12-24", 25, "2026-10-25").start, "2026-11-25");
assert.equal(offset("2026-03-29", 1), "2026-03-30");
assert.equal(perDay(101, 3), 33);
assert.equal(perDay(-10, 1), 0);
