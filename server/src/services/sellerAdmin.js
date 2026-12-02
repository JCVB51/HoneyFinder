import { pool } from "../db.js";
import { parseSellerStatus } from "../validate.js";

export async function adminSetSellerStatus(sellerId, status, { activate } = {}) {
  const parsed = parseSellerStatus(status);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const isActive =
    activate !== undefined ? Boolean(activate) : parsed.status === "approved";
  const { rows } = await pool.query(
    `
    UPDATE sellers
    SET status = $1,
        is_active = $2,
        updated_at = CURRENT_TIMESTAMP
    WHERE seller_id = $3
    RETURNING seller_id AS id, business_name AS "businessName", status, is_active AS "isActive", user_id AS "userId"
    `,
    [parsed.status, isActive, sellerId],
  );
  if (!rows[0]) return { ok: false, error: "Seller not found" };
  return { ok: true, seller: rows[0] };
}
