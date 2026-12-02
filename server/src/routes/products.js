import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { parseSlug, parseProductStatus } from "../validate.js";

const router = Router();

async function getOwnedSeller(userId) {
  const { rows } = await pool.query(
    `SELECT seller_id, status, is_active FROM sellers WHERE user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

function mapProduct(row, { includePrivate = false } = {}) {
  const base = {
    id: row.product_id ?? row.id,
    sellerId: row.seller_id ?? row.sellerId,
    slug: row.slug,
    publicCode: row.public_code ?? row.publicCode,
    title: row.title,
    description: row.description,
    honeyType: row.honey_type ?? row.honeyType,
    status: row.status,
    availabilityNotes: row.availability_notes ?? row.availabilityNotes,
    floralSource: row.floral_source ?? row.floralSource,
    harvestNotes: row.harvest_notes ?? row.harvestNotes,
    originNotes: row.origin_notes ?? row.originNotes,
    batchCode: row.batch_code ?? row.batchCode,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
    originDisclaimer:
      "Origin, floral source, harvest, and batch details are seller-provided claims. HoneyFinder does not independently verify them.",
  };
  if (!includePrivate && base.status !== "published") {
    return null;
  }
  return base;
}

// --- Seller-owned catalog (must be registered before /:sellerId/:slug) ---

router.get("/mine/list", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const seller = await getOwnedSeller(req.user.user_id);
  if (!seller) return res.status(404).json({ error: "Seller profile not found" });
  const { rows } = await pool.query(
    `
    SELECT product_id, seller_id, slug, public_code, title, description, honey_type, status,
           availability_notes, floral_source, harvest_notes, origin_notes, batch_code,
           created_at, updated_at
    FROM products WHERE seller_id = $1
    ORDER BY updated_at DESC
    `,
    [seller.seller_id],
  );
  return res.json({
    products: rows.map((r) => mapProduct(r, { includePrivate: true })),
  });
});

router.post("/mine", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const seller = await getOwnedSeller(req.user.user_id);
  if (!seller) return res.status(404).json({ error: "Seller profile not found" });

  const slug = parseSlug(req.body?.slug);
  if (!slug.ok) return res.status(400).json({ error: slug.error });
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  if (!title || title.length > 200) {
    return res.status(400).json({ error: "title is required (max 200 characters)" });
  }
  let status = "draft";
  if (req.body?.status !== undefined) {
    const parsed = parseProductStatus(req.body.status);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    status = parsed.status;
  }
  if (status === "published" && seller.status !== "approved") {
    return res.status(409).json({
      error: "Products can only be published after the seller profile is approved",
    });
  }

  try {
    const { rows } = await pool.query(
      `
      INSERT INTO products (
        seller_id, slug, title, description, honey_type, status,
        availability_notes, floral_source, harvest_notes, origin_notes, batch_code
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *
      `,
      [
        seller.seller_id,
        slug.slug,
        title,
        String(req.body?.description ?? "").slice(0, 10000),
        req.body?.honeyType ? String(req.body.honeyType).slice(0, 120) : null,
        status,
        req.body?.availabilityNotes ? String(req.body.availabilityNotes).slice(0, 2000) : null,
        req.body?.floralSource ? String(req.body.floralSource).slice(0, 2000) : null,
        req.body?.harvestNotes ? String(req.body.harvestNotes).slice(0, 2000) : null,
        req.body?.originNotes ? String(req.body.originNotes).slice(0, 2000) : null,
        req.body?.batchCode ? String(req.body.batchCode).slice(0, 80) : null,
      ],
    );
    return res.status(201).json({ product: mapProduct(rows[0], { includePrivate: true }) });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "A product with that slug already exists" });
    }
    throw err;
  }
});

router.patch("/mine/:productId", requireAuth, requireRole("seller", "admin"), async (req, res) => {
  const seller = await getOwnedSeller(req.user.user_id);
  if (!seller) return res.status(404).json({ error: "Seller profile not found" });
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ error: "Invalid product id" });
  }

  let status = null;
  if (req.body?.status !== undefined) {
    const parsed = parseProductStatus(req.body.status);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    status = parsed.status;
  }
  if (status === "published" && seller.status !== "approved") {
    return res.status(409).json({
      error: "Products can only be published after the seller profile is approved",
    });
  }

  const { rows } = await pool.query(
    `
    UPDATE products SET
      title = COALESCE($1, title),
      description = COALESCE($2, description),
      honey_type = COALESCE($3, honey_type),
      status = COALESCE($4, status),
      availability_notes = COALESCE($5, availability_notes),
      floral_source = COALESCE($6, floral_source),
      harvest_notes = COALESCE($7, harvest_notes),
      origin_notes = COALESCE($8, origin_notes),
      batch_code = COALESCE($9, batch_code),
      updated_at = CURRENT_TIMESTAMP
    WHERE product_id = $10 AND seller_id = $11
    RETURNING *
    `,
    [
      req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 200) : null,
      req.body?.description !== undefined ? String(req.body.description).slice(0, 10000) : null,
      req.body?.honeyType !== undefined ? String(req.body.honeyType).slice(0, 120) : null,
      status,
      req.body?.availabilityNotes !== undefined
        ? String(req.body.availabilityNotes).slice(0, 2000)
        : null,
      req.body?.floralSource !== undefined ? String(req.body.floralSource).slice(0, 2000) : null,
      req.body?.harvestNotes !== undefined ? String(req.body.harvestNotes).slice(0, 2000) : null,
      req.body?.originNotes !== undefined ? String(req.body.originNotes).slice(0, 2000) : null,
      req.body?.batchCode !== undefined ? String(req.body.batchCode).slice(0, 80) : null,
      productId,
      seller.seller_id,
    ],
  );
  if (!rows[0]) return res.status(404).json({ error: "Product not found" });
  return res.json({ product: mapProduct(rows[0], { includePrivate: true }) });
});

// POST /products/mine/:productId/images — metadata only (external URL)
router.post(
  "/mine/:productId/images",
  requireAuth,
  requireRole("seller", "admin"),
  async (req, res) => {
    const seller = await getOwnedSeller(req.user.user_id);
    if (!seller) return res.status(404).json({ error: "Seller profile not found" });
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: "Invalid product id" });
    }

    const owned = await pool.query(
      `SELECT product_id FROM products WHERE product_id = $1 AND seller_id = $2`,
      [productId, seller.seller_id],
    );
    if (owned.rowCount === 0) return res.status(404).json({ error: "Product not found" });

    // Binary upload path is intentionally unavailable without a storage provider.
    if (req.is("multipart/form-data")) {
      return res.status(503).json({
        error: "Binary image upload is unavailable",
        imageStorage: "not_implemented",
        detail:
          "No working image storage adapter is implemented. Large files are not stored in PostgreSQL.",
      });
    }

    const publicUrl = typeof req.body?.publicUrl === "string" ? req.body.publicUrl.trim() : "";
    if (!/^https?:\/\//i.test(publicUrl) || publicUrl.length > 2000) {
      return res.status(400).json({
        error: "publicUrl must be an http(s) URL (metadata-only; binary upload is unavailable)",
        imageStorage: "not_configured",
      });
    }

    const { rows } = await pool.query(
      `
      INSERT INTO media_assets (
        owner_user_id, seller_id, product_id, storage_provider, public_url,
        content_type, alt_text, visibility
      )
      VALUES ($1,$2,$3,'external_url',$4,$5,$6,'public')
      RETURNING media_id AS id, public_url AS "publicUrl", alt_text AS "altText",
                content_type AS "contentType", storage_provider AS "storageProvider"
      `,
      [
        req.user.user_id,
        seller.seller_id,
        productId,
        publicUrl,
        req.body?.contentType ? String(req.body.contentType).slice(0, 120) : null,
        req.body?.altText ? String(req.body.altText).slice(0, 255) : null,
      ],
    );
    return res.status(201).json({
      media: rows[0],
      imageStorage: "external_url_metadata",
      note: "Binary upload is not operational; only external URL metadata was stored.",
    });
  },
);

// --- Public product lookups (after /mine/* so "mine" is never treated as a sellerId) ---

// GET /products/by-code/:publicCode — QR-friendly public lookup
router.get("/by-code/:publicCode", async (req, res) => {
  const code = req.params.publicCode;
  const { rows } = await pool.query(
    `
    SELECT p.*, s.business_name AS seller_name, s.seller_id
    FROM products p
    JOIN sellers s ON s.seller_id = p.seller_id
    WHERE p.public_code = $1::uuid
      AND p.status = 'published'
      AND s.is_active AND s.status = 'approved'
    `,
    [code],
  );
  if (!rows[0]) return res.status(404).json({ error: "Product not found" });
  const product = mapProduct(rows[0], { includePrivate: true });
  return res.json({
    product,
    seller: { id: rows[0].seller_id, name: rows[0].seller_name },
  });
});

// GET /products/:sellerId/:slug — stable public URL (published + approved seller only)
router.get("/:sellerId/:slug", async (req, res) => {
  const sellerId = Number(req.params.sellerId);
  const slug = parseSlug(req.params.slug);
  if (!Number.isInteger(sellerId) || sellerId <= 0 || !slug.ok) {
    return res.status(400).json({ error: "Invalid product path" });
  }
  const { rows } = await pool.query(
    `
    SELECT p.*, s.business_name AS seller_name
    FROM products p
    JOIN sellers s ON s.seller_id = p.seller_id
    WHERE p.seller_id = $1 AND p.slug = $2 AND p.status = 'published'
      AND s.is_active AND s.status = 'approved'
    `,
    [sellerId, slug.slug],
  );
  if (!rows[0]) return res.status(404).json({ error: "Product not found" });
  return res.json({
    product: mapProduct(rows[0], { includePrivate: true }),
    seller: { id: sellerId, name: rows[0].seller_name },
  });
});

export default router;
