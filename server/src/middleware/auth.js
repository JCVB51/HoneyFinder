import { pool } from "../db.js";
import { config } from "../config.js";
import { hashToken } from "../services/tokens.js";

function extractRawToken(req) {
  const header = req.get("authorization");
  if (header && typeof header === "string" && header.toLowerCase().startsWith("bearer ")) {
    const bearer = header.slice(7).trim();
    if (bearer) return { raw: bearer, via: "bearer" };
  }
  const cookie = req.cookies?.[config.sessionCookieName];
  if (typeof cookie === "string" && cookie) return { raw: cookie, via: "cookie" };
  return null;
}

export function setSessionCookie(res, rawToken, expiresAt) {
  res.cookie(config.sessionCookieName, rawToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.sessionCookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/",
  });
}

/** Optional auth: attaches req.user / req.sessionId when a valid session exists. */
export async function loadSession(req, res, next) {
  req.user = null;
  req.sessionId = null;
  req.rawSessionToken = null;
  req.authVia = null;

  const extracted = extractRawToken(req);
  if (!extracted) return next();

  try {
    const tokenHash = hashToken(extracted.raw);
    const { rows } = await pool.query(
      `
      SELECT s.session_id, s.expires_at, s.revoked_at,
             u.user_id, u.email, u.display_name, u.role, u.is_active,
             u.email_verified_at, u.home_zip, u.created_at, u.deactivated_at
      FROM sessions s
      JOIN users u ON u.user_id = s.user_id
      WHERE s.token_hash = $1
      LIMIT 1
      `,
      [tokenHash],
    );
    const row = rows[0];
    const invalid =
      !row ||
      row.revoked_at ||
      new Date(row.expires_at) <= new Date() ||
      !row.is_active ||
      row.deactivated_at;

    if (invalid) {
      // Clear stale browser cookie when one was presented.
      if (extracted.via === "cookie") {
        clearSessionCookie(res);
      }
      return next();
    }

    req.rawSessionToken = extracted.raw;
    req.authVia = extracted.via;
    req.sessionId = row.session_id;
    req.user = {
      user_id: row.user_id,
      email: row.email,
      display_name: row.display_name,
      role: row.role,
      is_active: row.is_active,
      email_verified_at: row.email_verified_at,
      home_zip: row.home_zip,
      created_at: row.created_at,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return next();
  };
}
