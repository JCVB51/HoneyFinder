// HoneyFinder API server
// Clients (web / mobile) -> this API -> PostgreSQL. Apps never talk to the DB directly (SRS 25.7).
//
// Auth:
// - Web: opaque session in httpOnly cookie only (no raw token in JSON).
// - Mobile: same hashed opaque token via Authorization: Bearer when client=mobile.
// CSRF Origin checks apply to cookie-authenticated browser mutations; Bearer skips CSRF.

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { assertSafeConfig, config } from "./config.js";
import { loadSession } from "./middleware/auth.js";
import { csrfProtect } from "./middleware/csrf.js";
import healthRoutes from "./routes/health.js";
import sellersRoutes from "./routes/sellers.js";
import authRoutes from "./routes/auth.js";
import accountRoutes from "./routes/account.js";
import productsRoutes from "./routes/products.js";
import adminRoutes from "./routes/admin.js";
import qrRoutes from "./routes/qr.js";

assertSafeConfig();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true); // mobile / curl / non-browser
      if (config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

app.use(loadSession);
app.use(csrfProtect);

const router = express.Router();
router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/sellers", sellersRoutes);
router.use("/account", accountRoutes);
router.use("/products", productsRoutes);
router.use("/admin", adminRoutes);
router.use("/qr", qrRoutes);

app.use(config.basePath || "/", router);

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(config.port, config.host, () => {
  console.log(
    `HoneyFinder API listening on http://${config.host}:${config.port}${config.basePath}`,
  );
});
