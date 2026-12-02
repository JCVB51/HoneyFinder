// Central env config. Secrets stay in .env (never logged).

function bool(name, fallback = false) {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(v).toLowerCase());
}

function list(name, fallback = []) {
  const v = process.env[name];
  if (!v) return fallback;
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const authDevExposeTokensFlag = bool("AUTH_DEV_EXPOSE_TOKENS", false);

export const config = {
  port: Number(process.env.PORT ?? 3002),
  host: process.env.HOST ?? "127.0.0.1",
  basePath: process.env.BASE_PATH ?? "",
  nodeEnv,
  isProd: nodeEnv === "production",
  /** True only when NODE_ENV is exactly "development". */
  isDevelopment: nodeEnv === "development",

  sessionCookieName: process.env.SESSION_COOKIE_NAME ?? "hf_session",
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 14),
  cookieSecure: bool("COOKIE_SECURE", nodeEnv === "production"),

  corsOrigins: list("CORS_ORIGINS", [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:5174",
    "http://localhost:5174",
  ]),

  emailEnabled: bool("EMAIL_ENABLED", false),
  smtpUrl: process.env.SMTP_URL ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "HoneyFinder <noreply@example.test>",

  /** Raw env flag — never use alone for exposing tokens. */
  authDevExposeTokensFlag,

  imageStorageConfigured: bool("IMAGE_STORAGE_CONFIGURED", false),

  bcryptCost: Number(process.env.BCRYPT_COST ?? 12),
};

/**
 * Dev-only token echo is allowed only when NODE_ENV is explicitly "development"
 * AND AUTH_DEV_EXPOSE_TOKENS is true. Impossible in production.
 */
export function canExposeDevTokens(cfg = config) {
  return cfg.nodeEnv === "development" && cfg.authDevExposeTokensFlag === true;
}

/**
 * Throws if the process must not start with the current env.
 * - Production + AUTH_DEV_EXPOSE_TOKENS=true → hard fail
 * - EMAIL_ENABLED / IMAGE_STORAGE_CONFIGURED without a working adapter → hard fail
 */
export function assertSafeConfig(cfg = config) {
  if (cfg.isProd && cfg.authDevExposeTokensFlag) {
    throw new Error(
      "Refusing to start: AUTH_DEV_EXPOSE_TOKENS cannot be enabled when NODE_ENV=production",
    );
  }
  if (cfg.emailEnabled) {
    throw new Error(
      "Refusing to start: EMAIL_ENABLED=true but no working email transport adapter is implemented. Set EMAIL_ENABLED=false until outbound email is wired end-to-end.",
    );
  }
  if (cfg.imageStorageConfigured) {
    throw new Error(
      "Refusing to start: IMAGE_STORAGE_CONFIGURED=true but no working image storage adapter is implemented. Set IMAGE_STORAGE_CONFIGURED=false until uploads work end-to-end.",
    );
  }
}
