import { Router } from "express";
import { pool } from "../db.js";
import { parseNearQuery, parseZipOptional } from "../validate.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { PUBLIC_SELLER_SQL, PUBLIC_SELLER_WHERE, mapPublicSellerRow } from "../util/publicFields.js";
import { parsePagination, pageMeta } from "../util/pagination.js";

const router = Router();

// Distance SQL — same haversine as before; filters approved + active for public discovery.
const NEAR_SQL = `
  SELECT id, name, zip, lat, lng, miles
  FROM (
    SELECT ${PUBLIC_SELLER_SQL},
           3958.8 * 2 * asin(LEAST(1, sqrt(
             power(sin(radians(lat::float8 - $1) / 2), 2) +
             cos(radians($1)) * cos(radians(lat::float8)) *
             power(sin(radians(lng::float8 - $2) / 2), 2)
           ))) AS miles
    FROM sellers
    WHERE ${PUBLIC_SELLER_WHERE}
  ) AS with_distance
  WHERE miles <= $3
  ORDER BY miles
`;

// GET /sellers — public map pins
router.get("/", async (req, res) => {
  const { rows } = await pool.query(`
    SELECT ${PUBLIC_SELLER_SQL}
    FROM sellers
    WHERE ${PUBLIC_SELLER_WHERE}
    ORDER BY business_name
  `);
  res.json({ sellers: rows });
});

// GET /sellers/near?zip=&miles=
router.get("/near", async (req, res) => {
  const query = parseNearQuery(req.query);
  if (!query.ok) {
    return res.status(400).json({ error: query.error });
  }

  const zipResult = await pool.query(
    "SELECT lat::float8 AS lat, lng::float8 AS lng FROM zip_codes WHERE zip = $1",
    [query.zip],
  );
  if (zipResult.rowCount === 0) {
    return res.status(404).json({ error: `ZIP ${query.zip} is not in the ZIP table yet` });
  }
  const { lat, lng } = zipResult.rows[0];
  const { rows } = await pool.query(NEAR_SQL, [lat, lng, query.miles]);

  res.json({
    center: { zip: query.zip, lat, lng },
    radiusMiles: query.miles,
    sellers: rows.map((s) => ({ ...s, miles: Math.round(s.miles * 10) / 10 })),
  });
});

// GET /sellers/me — authenticated seller workspace profile
router.get("/me", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const { rows } = await pool.query(
    `
    SELECT seller_id AS id, business_name AS "businessName", description, contact_email AS "contactEmail",
           zip, lat::float8 AS lat, lng::float8 AS lng, is_active AS "isActive", status,
           public_phone AS "publicPhone", website_url AS "websiteUrl",
           created_at AS "createdAt", updated_at AS "updatedAt"
    FROM sellers WHERE user_id = $1
    `,
    [req.user.user_id],
  );
  if (!rows[0]) return res.status(404).json({ error: "Seller profile not found" });
  return res.json({ seller: rows[0] });
});

// PATCH /sellers/me — update own profile (does not auto-approve)
router.patch("/me", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const { rows: existingRows } = await pool.query(
    `SELECT seller_id, status FROM sellers WHERE user_id = $1`,
    [req.user.user_id],
  );
  const existing = existingRows[0];
  if (!existing) return res.status(404).json({ error: "Seller profile not found" });

  const businessName =
    req.body?.businessName !== undefined
      ? String(req.body.businessName).trim().slice(0, 120)
      : null;
  const description =
    req.body?.description !== undefined ? String(req.body.description).slice(0, 10000) : null;
  const publicPhone =
    req.body?.publicPhone !== undefined
      ? String(req.body.publicPhone || "").trim().slice(0, 40) || null
      : undefined;
  const websiteUrl =
    req.body?.websiteUrl !== undefined
      ? String(req.body.websiteUrl || "").trim().slice(0, 500) || null
      : undefined;

  let zip = undefined;
  let lat = undefined;
  let lng = undefined;
  if (req.body?.zip !== undefined) {
    const z = parseZipOptional(req.body.zip);
    if (!z.ok || !z.zip) return res.status(400).json({ error: z.error || "zip is required" });
    const zipRow = await pool.query(
      `SELECT lat::float8 AS lat, lng::float8 AS lng FROM zip_codes WHERE zip = $1`,
      [z.zip],
    );
    if (zipRow.rowCount === 0) {
      return res.status(400).json({ error: `ZIP ${z.zip} is not in the ZIP table yet` });
    }
    zip = z.zip;
    lat = zipRow.rows[0].lat;
    lng = zipRow.rows[0].lng;
  }

  // Optional explicit lat/lng override (still approximate public location)
  if (req.body?.lat !== undefined || req.body?.lng !== undefined) {
    const nextLat = Number(req.body.lat);
    const nextLng = Number(req.body.lng);
    if (!Number.isFinite(nextLat) || nextLat < -90 || nextLat > 90) {
      return res.status(400).json({ error: "lat is invalid" });
    }
    if (!Number.isFinite(nextLng) || nextLng < -180 || nextLng > 180) {
      return res.status(400).json({ error: "lng is invalid" });
    }
    lat = nextLat;
    lng = nextLng;
  }

  const { rows } = await pool.query(
    `
    UPDATE sellers SET
      business_name = COALESCE($1, business_name),
      description = COALESCE($2, description),
      zip = COALESCE($3, zip),
      lat = COALESCE($4, lat),
      lng = COALESCE($5, lng),
      public_phone = CASE WHEN $6::boolean THEN $7 ELSE public_phone END,
      website_url = CASE WHEN $8::boolean THEN $9 ELSE website_url END,
      updated_at = CURRENT_TIMESTAMP
    WHERE seller_id = $10
    RETURNING seller_id AS id, business_name AS "businessName", description, contact_email AS "contactEmail",
              zip, lat::float8 AS lat, lng::float8 AS lng, is_active AS "isActive", status,
              public_phone AS "publicPhone", website_url AS "websiteUrl",
              created_at AS "createdAt", updated_at AS "updatedAt"
    `,
    [
      businessName || null,
      description,
      zip ?? null,
      lat ?? null,
      lng ?? null,
      publicPhone !== undefined,
      publicPhone ?? null,
      websiteUrl !== undefined,
      websiteUrl ?? null,
      existing.seller_id,
    ],
  );
  return res.json({ seller: rows[0] });
});

// POST /sellers/me/submit — draft/rejected → pending_review
router.post("/me/submit", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const { rows } = await pool.query(
    `
    UPDATE sellers
    SET status = 'pending_review',
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1 AND status IN ('draft', 'rejected')
    RETURNING seller_id AS id, status, business_name AS "businessName"
    `,
    [req.user.user_id],
  );
  if (!rows[0]) {
    return res.status(409).json({
      error: "Seller profile cannot be submitted from its current status",
    });
  }
  return res.json({ seller: rows[0] });
});

// GET /sellers/:id — public detail (approved + active only)
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid seller id" });
  }

  const { rows } = await pool.query(
    `
    SELECT ${PUBLIC_SELLER_SQL},
           description,
           public_phone AS "publicPhone",
           website_url AS "websiteUrl"
    FROM sellers
    WHERE seller_id = $1 AND ${PUBLIC_SELLER_WHERE}
    `,
    [id],
  );
  if (!rows[0]) return res.status(404).json({ error: "Seller not found" });

  const seller = mapPublicSellerRow(rows[0]);
  // Explicitly omit contact_email
  return res.json({
    seller,
    originDisclaimer:
      "Any origin or harvest details on linked products are seller-provided and not independently verified by HoneyFinder.",
  });
});

// GET /sellers/:id/products — published products for public profile
router.get("/:id/products", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid seller id" });
  }
  const seller = await pool.query(
    `SELECT seller_id FROM sellers WHERE seller_id = $1 AND ${PUBLIC_SELLER_WHERE}`,
    [id],
  );
  if (seller.rowCount === 0) return res.status(404).json({ error: "Seller not found" });

  const { page, limit, offset } = parsePagination(req.query);
  const count = await pool.query(
    `SELECT count(*)::int AS total FROM products WHERE seller_id = $1 AND status = 'published'`,
    [id],
  );
  const { rows } = await pool.query(
    `
    SELECT product_id AS id, slug, public_code AS "publicCode", title, honey_type AS "honeyType",
           availability_notes AS "availabilityNotes", created_at AS "createdAt"
    FROM products
    WHERE seller_id = $1 AND status = 'published'
    ORDER BY title
    LIMIT $2 OFFSET $3
    `,
    [id, limit, offset],
  );
  return res.json({
    products: rows,
    pagination: pageMeta({ page, limit, total: count.rows[0].total }),
  });
});

export default router;
