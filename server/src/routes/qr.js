import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

/**
 * GET /qr/:code
 * Public QR landing. `code` is a product public_code (UUID).
 * Works without sign-in. Origin fields are seller-provided claims.
 */
router.get("/:code", async (req, res) => {
  const code = req.params.code;
  const { rows } = await pool.query(
    `
    SELECT p.product_id AS id, p.slug, p.public_code AS "publicCode", p.title, p.description,
           p.honey_type AS "honeyType", p.floral_source AS "floralSource",
           p.harvest_notes AS "harvestNotes", p.origin_notes AS "originNotes",
           p.batch_code AS "batchCode", p.availability_notes AS "availabilityNotes",
           s.seller_id AS "sellerId", s.business_name AS "sellerName", s.zip AS "sellerZip"
    FROM products p
    JOIN sellers s ON s.seller_id = p.seller_id
    WHERE p.public_code = $1::uuid
      AND p.status = 'published'
      AND s.is_active AND s.status = 'approved'
    `,
    [code],
  );
  if (!rows[0]) return res.status(404).json({ error: "QR target not found" });

  const row = rows[0];
  return res.json({
    product: {
      id: row.id,
      slug: row.slug,
      publicCode: row.publicCode,
      title: row.title,
      description: row.description,
      honeyType: row.honeyType,
      floralSource: row.floralSource,
      harvestNotes: row.harvestNotes,
      originNotes: row.originNotes,
      batchCode: row.batchCode,
      availabilityNotes: row.availabilityNotes,
      publicPath: `/products/${row.sellerId}/${row.slug}`,
    },
    seller: {
      id: row.sellerId,
      name: row.sellerName,
      zip: row.sellerZip,
    },
    originDisclaimer:
      "Origin, floral source, harvest, and batch details are seller-provided claims. HoneyFinder does not independently verify them and does not process checkout.",
  });
});

export default router;
