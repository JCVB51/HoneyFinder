// ---------------------------------------------------------------
// Unit tests for input validation (SRS 27.1 unit testing,
// 27.4 invalid-input testing). Uses Node's built-in test runner,
// so there's nothing extra to install. Run with: npm test
// ---------------------------------------------------------------
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNearQuery, DEFAULT_MILES } from "../src/validate.js";

test("accepts a valid ZIP and radius", () => {
  assert.deepEqual(parseNearQuery({ zip: "93301", miles: "25" }), { ok: true, zip: "93301", miles: 25 });
});

test("defaults the radius when miles is missing", () => {
  assert.deepEqual(parseNearQuery({ zip: "93301" }), { ok: true, zip: "93301", miles: DEFAULT_MILES });
});

test("rejects missing, short, and non-numeric ZIPs", () => {
  for (const zip of [undefined, "", "9330", "933011", "abcde", "93 01"]) {
    assert.equal(parseNearQuery({ zip }).ok, false, `zip=${zip}`);
  }
});

test("rejects a repeated zip parameter (arrives as an array)", () => {
  assert.equal(parseNearQuery({ zip: ["93301", "93309"] }).ok, false);
});

test("rejects SQL-looking input", () => {
  assert.equal(parseNearQuery({ zip: "93301'; DROP TABLE sellers;--" }).ok, false);
});

test("rejects out-of-range or non-numeric radii", () => {
  for (const miles of ["0", "-5", "101", "abc", ""]) {
    assert.equal(parseNearQuery({ zip: "93301", miles }).ok, false, `miles=${miles}`);
  }
});
