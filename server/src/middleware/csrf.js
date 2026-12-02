import { config } from "../config.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Extract Origin URL, or fall back to Referer origin.
 * @returns {string | null}
 */
export function browserOriginFromRequest(req) {
  const origin = req.get("origin");
  if (typeof origin === "string" && origin && origin !== "null") {
    return origin;
  }
  const referer = req.get("referer");
  if (typeof referer === "string" && referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return null;
    }
  }
  return null;
}

export function isAllowedBrowserOrigin(origin, allowedOrigins = config.corsOrigins) {
  if (!origin) return false;
  return allowedOrigins.includes(origin);
}

export function hasBearerAuthorization(req) {
  const header = req.get("authorization");
  return Boolean(
    header && typeof header === "string" && header.toLowerCase().startsWith("bearer "),
  );
}

/**
 * CSRF protection for cookie-authenticated browser mutations.
 * - Safe methods pass through.
 * - Only Authorization: Bearer may skip Origin checks (native mobile sessions).
 * - X-HoneyFinder-Client / client=mobile must NEVER bypass CSRF; those hints only
 *   affect whether login/register returns a bearer token in JSON (see auth routes).
 * - All other state-changing requests must present an Origin/Referer in CORS_ORIGINS
 *   (covers Vite same-origin proxy pages and configured production web origins).
 */
export function csrfProtect(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (hasBearerAuthorization(req)) return next();

  const origin = browserOriginFromRequest(req);
  if (!isAllowedBrowserOrigin(origin)) {
    return res.status(403).json({
      error: "CSRF validation failed: missing or disallowed Origin",
    });
  }
  return next();
}
