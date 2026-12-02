import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { parseDisplayName, parseZipOptional, parseRating } from "../validate.js";
import { mapPublicUser, PUBLIC_SELLER_WHERE } from "../util/publicFields.js";
import { parsePagination, pageMeta } from "../util/pagination.js";

const router = Router();

// PATCH /account/profile
router.patch("/profile", requireAuth, async (req, res) => {
  const updates = [];
  const params = [];

  if (req.body?.displayName !== undefined) {
    const name = parseDisplayName(req.body.displayName);
    if (!name.ok) return res.status(400).json({ error: name.error });
    params.push(name.displayName);
    updates.push(`display_name = $${params.length}`);
  }
  if (req.body?.homeZip !== undefined) {
    const zip = parseZipOptional(req.body.homeZip);
    if (!zip.ok) return res.status(400).json({ error: zip.error });
    if (zip.zip) {
      const exists = await pool.query(`SELECT 1 FROM zip_codes WHERE zip = $1`, [zip.zip]);
      if (exists.rowCount === 0) {
        return res.status(400).json({ error: `ZIP ${zip.zip} is not in the ZIP table yet` });
      }
    }
    params.push(zip.zip);
    updates.push(`home_zip = $${params.length}`);
  }
  if (updates.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }
  updates.push("updated_at = CURRENT_TIMESTAMP");
  params.push(req.user.user_id);
  const { rows } = await pool.query(
    `
    UPDATE users SET ${updates.join(", ")}
    WHERE user_id = $${params.length}
    RETURNING user_id, email, display_name, role, is_active, email_verified_at, home_zip, created_at
    `,
    params,
  );
  return res.json({ user: mapPublicUser(rows[0]) });
});

// --- Favorites ---

router.get("/favorites", requireAuth, async (req, res) => {
  const sellers = await pool.query(
    `
    SELECT s.seller_id AS id, s.business_name AS name, s.zip,
           s.lat::float8 AS lat, s.lng::float8 AS lng, f.created_at AS "savedAt"
    FROM favorite_sellers f
    JOIN sellers s ON s.seller_id = f.seller_id
    WHERE f.user_id = $1
    ORDER BY f.created_at DESC
    `,
    [req.user.user_id],
  );
  const products = await pool.query(
    `
    SELECT p.product_id AS id, p.slug, p.title, p.public_code AS "publicCode",
           p.seller_id AS "sellerId", f.created_at AS "savedAt"
    FROM favorite_products f
    JOIN products p ON p.product_id = f.product_id
    WHERE f.user_id = $1
    ORDER BY f.created_at DESC
    `,
    [req.user.user_id],
  );
  return res.json({ sellers: sellers.rows, products: products.rows });
});

router.post("/favorites/sellers/:sellerId", requireAuth, async (req, res) => {
  const sellerId = Number(req.params.sellerId);
  if (!Number.isInteger(sellerId) || sellerId <= 0) {
    return res.status(400).json({ error: "Invalid seller id" });
  }
  const pub = await pool.query(
    `SELECT seller_id FROM sellers WHERE seller_id = $1 AND ${PUBLIC_SELLER_WHERE}`,
    [sellerId],
  );
  if (pub.rowCount === 0) return res.status(404).json({ error: "Seller not found" });
  await pool.query(
    `
    INSERT INTO favorite_sellers (user_id, seller_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    `,
    [req.user.user_id, sellerId],
  );
  return res.status(201).json({ ok: true });
});

router.delete("/favorites/sellers/:sellerId", requireAuth, async (req, res) => {
  const sellerId = Number(req.params.sellerId);
  await pool.query(`DELETE FROM favorite_sellers WHERE user_id = $1 AND seller_id = $2`, [
    req.user.user_id,
    sellerId,
  ]);
  return res.json({ ok: true });
});

router.post("/favorites/products/:productId", requireAuth, async (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ error: "Invalid product id" });
  }
  const pub = await pool.query(
    `
    SELECT p.product_id
    FROM products p
    JOIN sellers s ON s.seller_id = p.seller_id
    WHERE p.product_id = $1 AND p.status = 'published' AND s.is_active AND s.status = 'approved'
    `,
    [productId],
  );
  if (pub.rowCount === 0) return res.status(404).json({ error: "Product not found" });
  await pool.query(
    `
    INSERT INTO favorite_products (user_id, product_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    `,
    [req.user.user_id, productId],
  );
  return res.status(201).json({ ok: true });
});

router.delete("/favorites/products/:productId", requireAuth, async (req, res) => {
  const productId = Number(req.params.productId);
  await pool.query(`DELETE FROM favorite_products WHERE user_id = $1 AND product_id = $2`, [
    req.user.user_id,
    productId,
  ]);
  return res.json({ ok: true });
});

// --- Reviews ---

router.get("/reviews/mine", requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    `
    SELECT review_id AS id, seller_id AS "sellerId", product_id AS "productId",
           rating, body, status, created_at AS "createdAt", updated_at AS "updatedAt"
    FROM reviews
    WHERE user_id = $1 AND status <> 'removed'
    ORDER BY created_at DESC
    `,
    [req.user.user_id],
  );
  return res.json({ reviews: rows });
});

router.post("/reviews", requireAuth, async (req, res) => {
  const rating = parseRating(req.body?.rating);
  if (!rating.ok) return res.status(400).json({ error: rating.error });
  const body = typeof req.body?.body === "string" ? req.body.body.slice(0, 5000) : "";
  const sellerId = req.body?.sellerId !== undefined ? Number(req.body.sellerId) : null;
  const productId = req.body?.productId !== undefined ? Number(req.body.productId) : null;

  if ((sellerId && productId) || (!sellerId && !productId)) {
    return res.status(400).json({ error: "Provide exactly one of sellerId or productId" });
  }

  if (sellerId) {
    if (!Number.isInteger(sellerId) || sellerId <= 0) {
      return res.status(400).json({ error: "Invalid sellerId" });
    }
    const ok = await pool.query(
      `SELECT 1 FROM sellers WHERE seller_id = $1 AND ${PUBLIC_SELLER_WHERE}`,
      [sellerId],
    );
    if (ok.rowCount === 0) return res.status(404).json({ error: "Seller not found" });
  }
  if (productId) {
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: "Invalid productId" });
    }
    const ok = await pool.query(
      `
      SELECT 1 FROM products p
      JOIN sellers s ON s.seller_id = p.seller_id
      WHERE p.product_id = $1 AND p.status = 'published' AND s.is_active AND s.status = 'approved'
      `,
      [productId],
    );
    if (ok.rowCount === 0) return res.status(404).json({ error: "Product not found" });
  }

  try {
    const { rows } = await pool.query(
      `
      INSERT INTO reviews (user_id, seller_id, product_id, rating, body, status)
      VALUES ($1, $2, $3, $4, $5, 'published')
      RETURNING review_id AS id, seller_id AS "sellerId", product_id AS "productId",
                rating, body, status, created_at AS "createdAt"
      `,
      [req.user.user_id, sellerId, productId, rating.rating, body],
    );
    return res.status(201).json({ review: rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "You already reviewed this item" });
    }
    throw err;
  }
});

router.delete("/reviews/:reviewId", requireAuth, async (req, res) => {
  const reviewId = Number(req.params.reviewId);
  const { rowCount } = await pool.query(
    `
    UPDATE reviews SET status = 'removed', updated_at = CURRENT_TIMESTAMP
    WHERE review_id = $1 AND user_id = $2 AND status <> 'removed'
    `,
    [reviewId, req.user.user_id],
  );
  if (!rowCount) return res.status(404).json({ error: "Review not found" });
  return res.json({ ok: true });
});

// --- Reports ---

router.post("/reports", requireAuth, async (req, res) => {
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 80) : "";
  if (!reason) return res.status(400).json({ error: "reason is required" });
  const details = typeof req.body?.details === "string" ? req.body.details.slice(0, 5000) : "";
  const sellerId = req.body?.sellerId != null ? Number(req.body.sellerId) : null;
  const productId = req.body?.productId != null ? Number(req.body.productId) : null;
  const reviewId = req.body?.reviewId != null ? Number(req.body.reviewId) : null;
  if (![sellerId, productId, reviewId].some((v) => Number.isInteger(v) && v > 0)) {
    return res.status(400).json({ error: "Provide sellerId, productId, and/or reviewId" });
  }
  const { rows } = await pool.query(
    `
    INSERT INTO reports (reporter_user_id, seller_id, product_id, review_id, reason, details)
    VALUES ($1,$2,$3,$4,$5,$6)
    RETURNING report_id AS id, status, created_at AS "createdAt"
    `,
    [
      req.user.user_id,
      Number.isInteger(sellerId) && sellerId > 0 ? sellerId : null,
      Number.isInteger(productId) && productId > 0 ? productId : null,
      Number.isInteger(reviewId) && reviewId > 0 ? reviewId : null,
      reason,
      details,
    ],
  );
  return res.status(201).json({ report: rows[0] });
});

// --- Notifications ---

router.get("/notifications", requireAuth, async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const count = await pool.query(
    `SELECT count(*)::int AS total FROM notifications WHERE user_id = $1`,
    [req.user.user_id],
  );
  const { rows } = await pool.query(
    `
    SELECT notification_id AS id, kind, title, body, link_path AS "linkPath",
           is_read AS "isRead", created_at AS "createdAt", read_at AS "readAt"
    FROM notifications
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT $2 OFFSET $3
    `,
    [req.user.user_id, limit, offset],
  );
  return res.json({
    notifications: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

router.post("/notifications/:id/read", requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { rowCount } = await pool.query(
    `
    UPDATE notifications
    SET is_read = true, read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
    WHERE notification_id = $1 AND user_id = $2
    `,
    [id, req.user.user_id],
  );
  if (!rowCount) return res.status(404).json({ error: "Notification not found" });
  return res.json({ ok: true });
});

router.get("/notification-preferences", requireAuth, async (req, res) => {
  const { rows } = await pool.query(
    `
    SELECT notify_nearby_sellers AS "notifyNearbySellers",
           notify_product_updates AS "notifyProductUpdates",
           notify_review_moderation AS "notifyReviewModeration",
           updated_at AS "updatedAt"
    FROM notification_preferences WHERE user_id = $1
    `,
    [req.user.user_id],
  );
  if (!rows[0]) {
    await pool.query(`INSERT INTO notification_preferences (user_id) VALUES ($1)`, [
      req.user.user_id,
    ]);
    return res.json({
      preferences: {
        notifyNearbySellers: true,
        notifyProductUpdates: true,
        notifyReviewModeration: true,
      },
    });
  }
  return res.json({ preferences: rows[0] });
});

router.put("/notification-preferences", requireAuth, async (req, res) => {
  const prefs = {
    notifyNearbySellers: Boolean(req.body?.notifyNearbySellers),
    notifyProductUpdates: Boolean(req.body?.notifyProductUpdates),
    notifyReviewModeration: Boolean(req.body?.notifyReviewModeration),
  };
  const { rows } = await pool.query(
    `
    INSERT INTO notification_preferences (
      user_id, notify_nearby_sellers, notify_product_updates, notify_review_moderation, updated_at
    ) VALUES ($1,$2,$3,$4, CURRENT_TIMESTAMP)
    ON CONFLICT (user_id) DO UPDATE SET
      notify_nearby_sellers = EXCLUDED.notify_nearby_sellers,
      notify_product_updates = EXCLUDED.notify_product_updates,
      notify_review_moderation = EXCLUDED.notify_review_moderation,
      updated_at = CURRENT_TIMESTAMP
    RETURNING notify_nearby_sellers AS "notifyNearbySellers",
              notify_product_updates AS "notifyProductUpdates",
              notify_review_moderation AS "notifyReviewModeration",
              updated_at AS "updatedAt"
    `,
    [
      req.user.user_id,
      prefs.notifyNearbySellers,
      prefs.notifyProductUpdates,
      prefs.notifyReviewModeration,
    ],
  );
  return res.json({
    preferences: rows[0],
    emailNotifications:
      "In-app preferences only. Email notifications require EMAIL_ENABLED and a working transport.",
  });
});

export default router;
