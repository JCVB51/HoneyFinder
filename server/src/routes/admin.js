import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { parseSellerStatus } from "../validate.js";
import { parsePagination, pageMeta } from "../util/pagination.js";
import { adminSetSellerStatus } from "../services/sellerAdmin.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

async function audit(adminUserId, action, targetType, targetId, details = {}) {
  await pool.query(
    `
    INSERT INTO admin_audit_log (admin_user_id, action, target_type, target_id, details)
    VALUES ($1, $2, $3, $4, $5::jsonb)
    `,
    [adminUserId, action, targetType, targetId, JSON.stringify(details)],
  );
}

// GET /admin/seller-applications
router.get("/seller-applications", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "pending_review";
  const parsed = parseSellerStatus(status);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { page, limit, offset } = parsePagination(req.query);

  const count = await pool.query(
    `SELECT count(*)::int AS total FROM sellers WHERE status = $1`,
    [parsed.status],
  );
  const { rows } = await pool.query(
    `
    SELECT s.seller_id AS id, s.business_name AS "businessName", s.status, s.zip,
           s.is_active AS "isActive", s.user_id AS "userId", s.created_at AS "createdAt",
           s.updated_at AS "updatedAt", u.email AS "ownerEmail", u.display_name AS "ownerName"
    FROM sellers s
    LEFT JOIN users u ON u.user_id = s.user_id
    WHERE s.status = $1
    ORDER BY s.updated_at ASC
    LIMIT $2 OFFSET $3
    `,
    [parsed.status, limit, offset],
  );
  return res.json({
    applications: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

// POST /admin/sellers/:id/status { status, activate? }
router.post("/sellers/:id/status", async (req, res) => {
  const sellerId = Number(req.params.id);
  if (!Number.isInteger(sellerId) || sellerId <= 0) {
    return res.status(400).json({ error: "Invalid seller id" });
  }
  const result = await adminSetSellerStatus(sellerId, req.body?.status, {
    activate: req.body?.activate,
  });
  if (!result.ok) {
    const code = result.error === "Seller not found" ? 404 : 400;
    return res.status(code).json({ error: result.error });
  }
  await audit(req.user.user_id, "seller.status_change", "seller", sellerId, {
    status: result.seller.status,
    isActive: result.seller.isActive,
  });

  if (result.seller.userId) {
    await pool.query(
      `
      INSERT INTO notifications (user_id, kind, title, body, link_path)
      VALUES ($1, 'seller_status', $2, $3, '/seller')
      `,
      [
        result.seller.userId,
        `Seller application ${result.seller.status}`,
        `Your seller profile status is now "${result.seller.status}".`,
      ],
    );
  }

  return res.json({ seller: result.seller });
});

// GET /admin/reports
router.get("/reports", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "open";
  const { page, limit, offset } = parsePagination(req.query);
  const count = await pool.query(
    `SELECT count(*)::int AS total FROM reports WHERE status = $1`,
    [status],
  );
  const { rows } = await pool.query(
    `
    SELECT report_id AS id, reporter_user_id AS "reporterUserId", seller_id AS "sellerId",
           product_id AS "productId", review_id AS "reviewId", reason, details, status,
           created_at AS "createdAt", resolved_at AS "resolvedAt"
    FROM reports
    WHERE status = $1
    ORDER BY created_at ASC
    LIMIT $2 OFFSET $3
    `,
    [status, limit, offset],
  );
  return res.json({
    reports: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

// POST /admin/reports/:id/resolve { status: resolved|dismissed }
router.post("/reports/:id/resolve", async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status === "dismissed" ? "dismissed" : "resolved";
  const { rows } = await pool.query(
    `
    UPDATE reports
    SET status = $1, resolved_at = CURRENT_TIMESTAMP, resolved_by = $2
    WHERE report_id = $3 AND status IN ('open', 'reviewing')
    RETURNING report_id AS id, status, resolved_at AS "resolvedAt"
    `,
    [status, req.user.user_id, id],
  );
  if (!rows[0]) return res.status(404).json({ error: "Report not found or already closed" });
  await audit(req.user.user_id, "report.resolve", "report", id, { status });
  return res.json({ report: rows[0] });
});

// GET /admin/reviews?status=published
router.get("/reviews", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "published";
  const { page, limit, offset } = parsePagination(req.query);
  const count = await pool.query(
    `SELECT count(*)::int AS total FROM reviews WHERE status = $1`,
    [status],
  );
  const { rows } = await pool.query(
    `
    SELECT review_id AS id, user_id AS "userId", seller_id AS "sellerId", product_id AS "productId",
           rating, body, status, created_at AS "createdAt"
    FROM reviews
    WHERE status = $1
    ORDER BY created_at DESC
    LIMIT $2 OFFSET $3
    `,
    [status, limit, offset],
  );
  return res.json({
    reviews: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

// POST /admin/reviews/:id/moderate { status: hidden|removed|published }
router.post("/reviews/:id/moderate", async (req, res) => {
  const id = Number(req.params.id);
  const allowed = ["hidden", "removed", "published", "pending"];
  const status = req.body?.status;
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${allowed.join(", ")}` });
  }
  const { rows } = await pool.query(
    `
    UPDATE reviews SET status = $1, updated_at = CURRENT_TIMESTAMP
    WHERE review_id = $2
    RETURNING review_id AS id, status, user_id AS "userId"
    `,
    [status, id],
  );
  if (!rows[0]) return res.status(404).json({ error: "Review not found" });
  await audit(req.user.user_id, "review.moderate", "review", id, { status });
  await pool.query(
    `
    INSERT INTO notifications (user_id, kind, title, body, link_path)
    VALUES ($1, 'review_moderation', $2, $3, '/account')
    `,
    [
      rows[0].userId,
      "Review moderation update",
      `One of your reviews is now "${status}".`,
    ],
  );
  return res.json({ review: { id: rows[0].id, status: rows[0].status } });
});

// GET /admin/users
router.get("/users", async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const count = await pool.query(`SELECT count(*)::int AS total FROM users`);
  const { rows } = await pool.query(
    `
    SELECT user_id AS id, email, display_name AS "displayName", role, is_active AS "isActive",
           email_verified_at AS "emailVerifiedAt", created_at AS "createdAt",
           deactivated_at AS "deactivatedAt"
    FROM users
    ORDER BY created_at DESC
    LIMIT $1 OFFSET $2
    `,
    [limit, offset],
  );
  return res.json({
    users: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

// POST /admin/users/:id/deactivate
router.post("/users/:id/deactivate", async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.user_id) {
    return res.status(400).json({ error: "Cannot deactivate your own admin account here" });
  }
  const { rows } = await pool.query(
    `
    UPDATE users
    SET is_active = false, deactivated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1 AND role <> 'admin'
    RETURNING user_id AS id, email, role, is_active AS "isActive"
    `,
    [id],
  );
  if (!rows[0]) return res.status(404).json({ error: "User not found or cannot be deactivated" });
  await pool.query(
    `UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL`,
    [id],
  );
  await pool.query(
    `
    UPDATE sellers SET is_active = false, status = 'suspended', updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1
    `,
    [id],
  );
  await audit(req.user.user_id, "user.deactivate", "user", id, {});
  return res.json({ user: rows[0] });
});

// GET /admin/audit
router.get("/audit", async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, { defaultLimit: 50 });
  const count = await pool.query(`SELECT count(*)::int AS total FROM admin_audit_log`);
  const { rows } = await pool.query(
    `
    SELECT audit_id AS id, admin_user_id AS "adminUserId", action, target_type AS "targetType",
           target_id AS "targetId", details, created_at AS "createdAt"
    FROM admin_audit_log
    ORDER BY created_at DESC
    LIMIT $1 OFFSET $2
    `,
    [limit, offset],
  );
  return res.json({
    entries: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

export default router;
