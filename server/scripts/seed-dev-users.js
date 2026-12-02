/**
 * Creates fake local accounts for development (consumer, seller, admin).
 * Safe passwords are hard-coded for local use only — never use these in production.
 *
 * Usage (from server/):
 *   node --env-file=.env scripts/seed-dev-users.js
 *
 * Idempotent on email. Does not print password hashes.
 * Admin cannot be created via the public registration API.
 */

import { pool } from "../src/db.js";
import { hashPassword } from "../src/services/password.js";

const FAKE_PASSWORD = "DevPassword123!";

const ACCOUNTS = [
  {
    email: "consumer.dev@example.test",
    displayName: "Dev Consumer",
    role: "consumer",
  },
  {
    email: "seller.dev@example.test",
    displayName: "Dev Seller",
    role: "seller",
    businessName: "Dev Seller Apiary",
    zip: "93301",
    // Keep out of public discovery until admin approves (status draft, inactive).
  },
  {
    email: "admin.dev@example.test",
    displayName: "Dev Admin",
    role: "admin",
  },
];

async function upsertUser({ email, displayName, role, passwordHash }) {
  const existing = await pool.query(`SELECT user_id, role FROM users WHERE email = $1`, [email]);
  if (existing.rowCount) {
    return { userId: existing.rows[0].user_id, created: false };
  }
  const { rows } = await pool.query(
    `
    INSERT INTO users (email, password_hash, display_name, role, email_verified_at)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
    RETURNING user_id
    `,
    [email, passwordHash, displayName, role],
  );
  await pool.query(`INSERT INTO notification_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
    rows[0].user_id,
  ]);
  return { userId: rows[0].user_id, created: true };
}

async function ensureSeller(userId, { businessName, zip, email }) {
  const existing = await pool.query(`SELECT seller_id FROM sellers WHERE user_id = $1`, [userId]);
  if (existing.rowCount) return existing.rows[0].seller_id;

  const zipRow = await pool.query(
    `SELECT lat::float8 AS lat, lng::float8 AS lng FROM zip_codes WHERE zip = $1`,
    [zip],
  );
  if (!zipRow.rowCount) throw new Error(`Missing zip ${zip} — run database/02_seed.sql first`);

  const { rows } = await pool.query(
    `
    INSERT INTO sellers (
      business_name, description, contact_email, zip, lat, lng,
      is_active, status, user_id
    ) VALUES ($1, $2, $3, $4, $5, $6, false, 'draft', $7)
    RETURNING seller_id
    `,
    [
      businessName,
      "Fake development seller profile.",
      email,
      zip,
      zipRow.rows[0].lat,
      zipRow.rows[0].lng,
      userId,
    ],
  );
  return rows[0].seller_id;
}

async function main() {
  const passwordHash = await hashPassword(FAKE_PASSWORD);
  for (const account of ACCOUNTS) {
    const { userId, created } = await upsertUser({
      ...account,
      passwordHash,
    });
    if (account.role === "seller") {
      await ensureSeller(userId, account);
    }
    console.log(
      `${created ? "created" : "exists "} ${account.role.padEnd(8)} ${account.email}`,
    );
  }
  console.log("Fake password for all of the above (local only): DevPassword123!");
  console.log("Promote a seller to public discovery via admin status endpoints after login.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
