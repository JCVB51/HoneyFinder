import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  INTEGRATION_TEST_DATABASE,
  assertIntegrationDatabaseName,
} from "../src/util/dbIsolation.js";

describe("integration database isolation", () => {
  it("allows only honeyfinder_test", () => {
    assert.equal(assertIntegrationDatabaseName("honeyfinder_test"), INTEGRATION_TEST_DATABASE);
    assert.equal(assertIntegrationDatabaseName("  honeyfinder_test  "), INTEGRATION_TEST_DATABASE);
  });

  it("refuses the development database honeyfinder", () => {
    assert.throws(() => assertIntegrationDatabaseName("honeyfinder"), /honeyfinder/);
  });

  it("refuses any other database name", () => {
    assert.throws(() => assertIntegrationDatabaseName("postgres"), /honeyfinder_test/);
    assert.throws(() => assertIntegrationDatabaseName("honeyfinder_dev"), /honeyfinder_test/);
    assert.throws(() => assertIntegrationDatabaseName(""), /empty|honeyfinder_test/i);
    assert.throws(() => assertIntegrationDatabaseName(undefined), /empty|honeyfinder_test/i);
  });
});
