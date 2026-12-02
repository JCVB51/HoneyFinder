import { Router } from "express";
import { pool } from "../db.js";
import { getEmailDeliveryStatus, getImageStorageStatus } from "../services/capabilities.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      database: "ok",
      emailDelivery: getEmailDeliveryStatus(),
      imageStorage: getImageStorageStatus(),
    });
  } catch (err) {
    console.error("Health check database error:", err.message);
    res.status(503).json({
      status: "degraded",
      database: "unreachable",
      emailDelivery: getEmailDeliveryStatus(),
      imageStorage: getImageStorageStatus(),
    });
  }
});

export default router;
