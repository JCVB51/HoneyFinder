import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseEmail,
  parseRegisterRole,
  parseRating,
  parseSlug,
  parseNearQuery,
} from "../src/validate.js";
import { hashPassword, verifyPassword, validatePasswordStrength } from "../src/services/password.js";
import { createOpaqueToken, hashToken } from "../src/services/tokens.js";

describe("auth-related validation", () => {
  it("accepts valid emails and rejects bad ones", () => {
    assert.equal(parseEmail("Dev@Example.TEST").ok, true);
    assert.equal(parseEmail("Dev@Example.TEST").email, "dev@example.test");
    assert.equal(parseEmail("not-an-email").ok, false);
  });

  it("blocks admin self-registration roles", () => {
    assert.deepEqual(parseRegisterRole("consumer"), { ok: true, role: "consumer" });
    assert.deepEqual(parseRegisterRole("seller"), { ok: true, role: "seller" });
    assert.equal(parseRegisterRole("admin").ok, false);
  });

  it("validates ratings and slugs", () => {
    assert.deepEqual(parseRating(5), { ok: true, rating: 5 });
    assert.equal(parseRating(0).ok, false);
    assert.deepEqual(parseSlug("wildflower-jar"), { ok: true, slug: "wildflower-jar" });
    assert.equal(parseSlug("Bad Slug").ok, false);
  });
});

describe("password hashing", () => {
  it("hashes and verifies without storing plaintext", async () => {
    const strength = validatePasswordStrength("DevPassword123!");
    assert.equal(strength.ok, true);
    const hash = await hashPassword("DevPassword123!");
    assert.equal(hash.includes("DevPassword123!"), false);
    assert.equal(await verifyPassword("DevPassword123!", hash), true);
    assert.equal(await verifyPassword("wrong-password", hash), false);
  });
});

describe("opaque tokens", () => {
  it("hashes tokens to 64-char hex", () => {
    const token = createOpaqueToken();
    const digest = hashToken(token);
    assert.equal(digest.length, 64);
    assert.match(digest, /^[a-f0-9]+$/);
    assert.notEqual(digest, token);
  });
});

describe("near query still works", () => {
  it("defaults miles and rejects invalid zip", () => {
    assert.deepEqual(parseNearQuery({ zip: "93301" }), { ok: true, zip: "93301", miles: 10 });
    assert.equal(parseNearQuery({ zip: "93" }).ok, false);
  });
});
