/**
 * Integration-test database guard.
 * Unit tests must not import a live pool. Integration suites that do connect
 * must call assertIntegrationDatabaseName() first.
 *
 * Refuses honeyfinder (dev) and any name other than honeyfinder_test.
 * Does not create databases and does not require CREATEDB on the app role.
 */

export const INTEGRATION_TEST_DATABASE = "honeyfinder_test";
export const FORBIDDEN_DEV_DATABASE = "honeyfinder";

/**
 * @param {string | undefined | null} databaseName
 * @returns {string} normalized database name when allowed
 */
export function assertIntegrationDatabaseName(databaseName) {
  const name = typeof databaseName === "string" ? databaseName.trim() : "";
  if (!name) {
    throw new Error(
      `Integration tests require PGDATABASE=${INTEGRATION_TEST_DATABASE}. Refusing empty database name.`,
    );
  }
  if (name === FORBIDDEN_DEV_DATABASE) {
    throw new Error(
      `Refusing to run integration tests against development database "${FORBIDDEN_DEV_DATABASE}". Use "${INTEGRATION_TEST_DATABASE}" only.`,
    );
  }
  if (name !== INTEGRATION_TEST_DATABASE) {
    throw new Error(
      `Refusing to run integration tests against database "${name}". Only "${INTEGRATION_TEST_DATABASE}" is allowed.`,
    );
  }
  return name;
}
