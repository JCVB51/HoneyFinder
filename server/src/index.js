// HoneyFinder API server
// Android app  ->  this API  ->  PostgreSQL. The app never talks to the database directly (SRS 25.7)

// Endpoints:
//   GET /health                          is the server + DB up?
//   GET /sellers                         all active sellers (map pins)
//   GET /sellers/near?zip=93301&miles=10 sellers within a radius of a ZIP

import express from "express";
import { pool } from "./db.js";
import { parseNearQuery } from "./validate.js";

const PORT = Number(process.env.PORT ?? 3002);
const HOST = process.env.HOST ?? "127.0.0.1";
const BASE_PATH = process.env.BASE_PATH ?? "";

const app = express();
app.disable("x-powered-by"); // don't advertise the framework in response headers


// Tiny request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

const router = express.Router();


// --- GET /health -------------------------------------------------
// Used to check a deployment: proves the server is running AND can reach the database.
router.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "ok" });
  } catch (err) {
    console.error("Health check database error:", err.message);
    res.status(503).json({ status: "degraded", database: "unreachable" });
  }
});


// --- GET /sellers ------------------------------------------------
// Every active seller for the initial map load
// Column names follow Juan's schema (database/01_schema.sql). The aliases (seller_id AS id, business_name AS name) keep the JSON the app sees stable even if column names change again; only this file changes
// lat/lng are NUMERIC in the database, which the "pg" library returns as strings (to avoid rounding). ::float8 turns them into normal numbers so the app receives JSON numbers.
// Deliberately NOT returned: contact_email. It's private seller information and only becomes public if the seller chooses (SRS 9.3)
router.get("/sellers", async (req, res) => {
  const { rows } = await pool.query(`
    SELECT seller_id AS id, business_name AS name, zip,
           lat::float8 AS lat, lng::float8 AS lng
    FROM sellers
    WHERE is_active
    ORDER BY business_name
  `);
  res.json({ sellers: rows });
});


// Distance in miles from a center point ($1 = lat, $2 = lng) to each seller, using the haversine formula in plain SQL; the same formula as Juan's database/03_search_queries.sql.
// 3958.8 = Earth's radius in miles. LEAST(1, ...) guards against floating-point rounding pushing asin() past its domain.
// All user input goes in as $1/$2/$3 parameters, never pasted into the SQL string, so SQL injection isn't possible.
const NEAR_SQL = `
  SELECT id, name, zip, lat, lng, miles
  FROM (
    SELECT seller_id AS id, business_name AS name, zip,
           lat::float8 AS lat, lng::float8 AS lng,
           3958.8 * 2 * asin(LEAST(1, sqrt(
             power(sin(radians(lat::float8 - $1) / 2), 2) +
             cos(radians($1)) * cos(radians(lat::float8)) *
             power(sin(radians(lng::float8 - $2) / 2), 2)
           ))) AS miles
    FROM sellers
    WHERE is_active
  ) AS with_distance
  WHERE miles <= $3
  ORDER BY miles
`;


// --- GET /sellers/near?zip=93301&miles=10 ------------------------
// Geographic search (SRS 14.3). Distance filtering now happens in the database instead of on the device.
router.get("/sellers/near", async (req, res) => {
  const query = parseNearQuery(req.query);
  if (!query.ok) {
    return res.status(400).json({ error: query.error });
  }

  // 1) Look up the ZIP's center point.
  const zipResult = await pool.query(
    "SELECT lat::float8 AS lat, lng::float8 AS lng FROM zip_codes WHERE zip = $1",
    [query.zip],
  );
  if (zipResult.rowCount === 0) {
    return res.status(404).json({ error: `ZIP ${query.zip} is not in the ZIP table yet` });
  }
  const { lat, lng } = zipResult.rows[0];

  // 2) Find active sellers within the radius, nearest first.
  const { rows } = await pool.query(NEAR_SQL, [lat, lng, query.miles]);

  res.json({
    center: { zip: query.zip, lat, lng }, // the app flies the map here
    radiusMiles: query.miles,
    sellers: rows.map((s) => ({ ...s, miles: Math.round(s.miles * 10) / 10 })),
  });
});

app.use(BASE_PATH || "/", router);

// Unknown route: JSON 404 instead of Express's default HTML page.
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Any unexpected error (e.g. database down). Express 5 forwards errors from async handlers here automatically. Details go to the server log; the client only gets a generic message, so internals like table names never leak (SRS 25).
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, HOST, () => {
  console.log(`HoneyFinder API listening on http://${HOST}:${PORT}${BASE_PATH}`);
});