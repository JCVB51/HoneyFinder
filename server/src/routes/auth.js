import { Router } from "express";
import { pool } from "../db.js";
import { canExposeDevTokens, config } from "../config.js";
import { hashPassword, verifyPassword, validatePasswordStrength } from "../services/password.js";
import { createOpaqueToken, hashToken } from "../services/tokens.js";
import { sendEmail } from "../services/email.js";
import {
  parseEmail,
  parseDisplayName,
  parseRegisterRole,
  parseZipOptional,
} from "../validate.js";
import {
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
} from "../middleware/auth.js";
import { authStrictLimiter, authRecoveryLimiter } from "../middleware/rateLimit.js";
import { mapPublicUser } from "../util/publicFields.js";

const router = Router();

function sessionExpiryDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + config.sessionTtlDays);
  return d;
}

/** Native mobile clients opt in via header or body; web defaults to cookie-only. */
export function wantsMobileBearer(req) {
  return (
    req.get("x-honeyfinder-client") === "mobile" ||
    req.body?.client === "mobile"
  );
}

/** Web: cookie only (no raw token). Mobile: include bearer token in JSON. */
export function buildSessionPayload(session, { includeBearer }) {
  const base = {
    expiresAt: session.expiresAt.toISOString(),
    delivery: includeBearer ? "bearer" : "cookie",
  };
  if (includeBearer) {
    return { ...base, token: session.rawToken };
  }
  return base;
}

async function createSession(userId, req) {
  const rawToken = createOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = sessionExpiryDate();
  const { rows } = await pool.query(
    `
    INSERT INTO sessions (user_id, token_hash, expires_at, user_agent, ip_address)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING session_id
    `,
    [
      userId,
      tokenHash,
      expiresAt.toISOString(),
      req.get("user-agent") ?? null,
      req.ip ?? null,
    ],
  );
  return { rawToken, expiresAt, sessionId: rows[0].session_id };
}

async function createEmailToken(userId, purpose, ttlHours) {
  const rawToken = createOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000);
  await pool.query(
    `
    INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at)
    VALUES ($1, $2, $3, $4)
    `,
    [userId, purpose, tokenHash, expiresAt.toISOString()],
  );
  return { rawToken, expiresAt };
}

const GENERIC_LOGIN_ERROR = "Invalid email or password";

// POST /auth/register — consumer or seller only (never admin)
router.post("/register", authStrictLimiter, async (req, res) => {
  const email = parseEmail(req.body?.email);
  if (!email.ok) return res.status(400).json({ error: email.error });
  const displayName = parseDisplayName(req.body?.displayName);
  if (!displayName.ok) return res.status(400).json({ error: displayName.error });
  const role = parseRegisterRole(req.body?.role);
  if (!role.ok) return res.status(400).json({ error: role.error });
  const passwordCheck = validatePasswordStrength(req.body?.password);
  if (!passwordCheck.ok) return res.status(400).json({ error: passwordCheck.error });

  const passwordHash = await hashPassword(req.body.password);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const insertUser = await client.query(
      `
      INSERT INTO users (email, password_hash, display_name, role)
      VALUES ($1, $2, $3, $4)
      RETURNING user_id, email, display_name, role, is_active, email_verified_at, home_zip, created_at
      `,
      [email.email, passwordHash, displayName.displayName, role.role],
    );
    const user = insertUser.rows[0];

    await client.query(
      `INSERT INTO notification_preferences (user_id) VALUES ($1)`,
      [user.user_id],
    );

    let seller = null;
    if (role.role === "seller") {
      const businessName =
        typeof req.body?.businessName === "string" && req.body.businessName.trim()
          ? req.body.businessName.trim().slice(0, 120)
          : `${displayName.displayName}'s Apiary`;
      const zip = parseZipOptional(req.body?.zip);
      if (!zip.ok) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: zip.error });
      }
      if (!zip.zip) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "zip is required for seller registration" });
      }
      const zipRow = await client.query(
        `SELECT lat::float8 AS lat, lng::float8 AS lng FROM zip_codes WHERE zip = $1`,
        [zip.zip],
      );
      if (zipRow.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: `ZIP ${zip.zip} is not in the ZIP table yet` });
      }
      const { lat, lng } = zipRow.rows[0];
      const sellerInsert = await client.query(
        `
        INSERT INTO sellers (
          business_name, description, contact_email, zip, lat, lng,
          is_active, status, user_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, false, 'draft', $7)
        RETURNING seller_id, business_name, status, zip, is_active
        `,
        [
          businessName,
          "Seller profile draft — complete onboarding before submitting for review.",
          email.email,
          zip.zip,
          lat,
          lng,
          user.user_id,
        ],
      );
      seller = {
        id: sellerInsert.rows[0].seller_id,
        businessName: sellerInsert.rows[0].business_name,
        status: sellerInsert.rows[0].status,
        zip: sellerInsert.rows[0].zip,
        isActive: sellerInsert.rows[0].is_active,
      };
    }

    const verifyRaw = createOpaqueToken();
    const verifyHash = hashToken(verifyRaw);
    const verifyExpires = new Date(Date.now() + 48 * 3600 * 1000);
    await client.query(
      `
      INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at)
      VALUES ($1, 'email_verify', $2, $3)
      `,
      [user.user_id, verifyHash, verifyExpires.toISOString()],
    );
    await client.query("COMMIT");

    const mail = await sendEmail({
      to: email.email,
      subject: "Verify your HoneyFinder email",
      text: `Verify with token: ${verifyRaw}`,
    });

    const session = await createSession(user.user_id, req);
    setSessionCookie(res, session.rawToken, session.expiresAt);
    const includeBearer = wantsMobileBearer(req);

    const body = {
      user: mapPublicUser(user),
      seller,
      emailDelivery: mail.emailDelivery,
      message:
        mail.emailDelivery === "available" && mail.sent
          ? "Account created. Check your email to verify."
          : "Account created. Email verification is pending; outbound email is not available on this server.",
      session: buildSessionPayload(session, { includeBearer }),
    };
    if (canExposeDevTokens()) {
      body.devEmailVerifyToken = verifyRaw;
    }
    return res.status(201).json(body);
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code === "23505") {
      return res.status(409).json({ error: "An account with that email already exists" });
    }
    throw err;
  } finally {
    client.release();
  }
});

// POST /auth/login
router.post("/login", authStrictLimiter, async (req, res) => {
  const email = parseEmail(req.body?.email);
  if (!email.ok) return res.status(400).json({ error: GENERIC_LOGIN_ERROR });
  if (typeof req.body?.password !== "string") {
    return res.status(400).json({ error: GENERIC_LOGIN_ERROR });
  }

  const { rows } = await pool.query(
    `
    SELECT user_id, email, display_name, role, is_active, email_verified_at,
           home_zip, created_at, password_hash, deactivated_at
    FROM users WHERE email = $1
    `,
    [email.email],
  );
  const user = rows[0];
  const ok = user && (await verifyPassword(req.body.password, user.password_hash));
  if (!ok || !user.is_active || user.deactivated_at) {
    return res.status(401).json({ error: GENERIC_LOGIN_ERROR });
  }

  const session = await createSession(user.user_id, req);
  setSessionCookie(res, session.rawToken, session.expiresAt);
  const includeBearer = wantsMobileBearer(req);

  return res.json({
    user: mapPublicUser(user),
    session: buildSessionPayload(session, { includeBearer }),
  });
});

// POST /auth/logout
router.post("/logout", requireAuth, async (req, res) => {
  await pool.query(
    `UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE session_id = $1 AND revoked_at IS NULL`,
    [req.sessionId],
  );
  clearSessionCookie(res);
  return res.json({ ok: true });
});

// GET /auth/me
router.get("/me", requireAuth, async (req, res) => {
  let seller = null;
  if (req.user.role === "seller" || req.user.role === "admin") {
    const { rows } = await pool.query(
      `
      SELECT seller_id AS id, business_name AS "businessName", status, zip, is_active AS "isActive"
      FROM sellers WHERE user_id = $1
      `,
      [req.user.user_id],
    );
    seller = rows[0] ?? null;
  }
  return res.json({ user: mapPublicUser(req.user), seller });
});

// POST /auth/change-password
router.post("/change-password", requireAuth, async (req, res) => {
  if (typeof req.body?.currentPassword !== "string" || typeof req.body?.newPassword !== "string") {
    return res.status(400).json({ error: "currentPassword and newPassword are required" });
  }
  const strength = validatePasswordStrength(req.body.newPassword);
  if (!strength.ok) return res.status(400).json({ error: strength.error });

  const { rows } = await pool.query(`SELECT password_hash FROM users WHERE user_id = $1`, [
    req.user.user_id,
  ]);
  const match = await verifyPassword(req.body.currentPassword, rows[0]?.password_hash);
  if (!match) return res.status(401).json({ error: "Current password is incorrect" });

  const passwordHash = await hashPassword(req.body.newPassword);
  await pool.query(
    `UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2`,
    [passwordHash, req.user.user_id],
  );
  // Revoke other sessions
  await pool.query(
    `
    UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP
    WHERE user_id = $1 AND session_id <> $2 AND revoked_at IS NULL
    `,
    [req.user.user_id, req.sessionId],
  );
  return res.json({ ok: true });
});

// POST /auth/deactivate
router.post("/deactivate", requireAuth, async (req, res) => {
  if (req.user.role === "admin") {
    return res.status(403).json({ error: "Admin accounts cannot self-deactivate via API" });
  }
  await pool.query(
    `
    UPDATE users
    SET is_active = false, deactivated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1
    `,
    [req.user.user_id],
  );
  await pool.query(
    `UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL`,
    [req.user.user_id],
  );
  await pool.query(
    `
    UPDATE sellers SET is_active = false, status = 'suspended', updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1
    `,
    [req.user.user_id],
  );
  clearSessionCookie(res);
  return res.json({ ok: true });
});

// POST /auth/request-email-verification
router.post("/request-email-verification", requireAuth, authRecoveryLimiter, async (req, res) => {
  if (req.user.email_verified_at) {
    return res.json({
      ok: true,
      message: "Email is already verified",
      emailDelivery: "not_needed",
    });
  }
  const verify = await createEmailToken(req.user.user_id, "email_verify", 48);
  const mail = await sendEmail({
    to: req.user.email,
    subject: "Verify your HoneyFinder email",
    text: `Verify with token: ${verify.rawToken}`,
  });
  const body = {
    ok: true,
    emailDelivery: mail.emailDelivery,
    message:
      mail.emailDelivery === "sent"
        ? "Verification email sent."
        : "Verification token created, but outbound email is not configured on this server.",
  };
  if (canExposeDevTokens()) body.devEmailVerifyToken = verify.rawToken;
  return res.json(body);
});

// POST /auth/verify-email { token }
router.post("/verify-email", async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== "string" || !token) {
    return res.status(400).json({ error: "token is required" });
  }
  const tokenHash = hashToken(token);
  const { rows } = await pool.query(
    `
    SELECT token_id, user_id, expires_at, used_at
    FROM email_tokens
    WHERE token_hash = $1 AND purpose = 'email_verify'
    `,
    [tokenHash],
  );
  const row = rows[0];
  if (!row || row.used_at || new Date(row.expires_at) <= new Date()) {
    return res.status(400).json({ error: "Invalid or expired token" });
  }
  await pool.query(`UPDATE email_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_id = $1`, [
    row.token_id,
  ]);
  await pool.query(
    `
    UPDATE users SET email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP),
                     updated_at = CURRENT_TIMESTAMP
    WHERE user_id = $1
    `,
    [row.user_id],
  );
  return res.json({ ok: true });
});

// POST /auth/forgot-password { email } — always generic
router.post("/forgot-password", authRecoveryLimiter, async (req, res) => {
  const email = parseEmail(req.body?.email);
  const generic = {
    ok: true,
    message:
      "If an account exists for that email, password reset instructions will be available when email delivery is configured.",
    emailDelivery: config.emailEnabled ? "attempted" : "not_configured",
  };
  if (!email.ok) return res.json(generic);

  const { rows } = await pool.query(
    `SELECT user_id, email, is_active, deactivated_at FROM users WHERE email = $1`,
    [email.email],
  );
  const user = rows[0];
  if (!user || !user.is_active || user.deactivated_at) {
    return res.json(generic);
  }

  const reset = await createEmailToken(user.user_id, "password_reset", 2);
  const mail = await sendEmail({
    to: user.email,
    subject: "HoneyFinder password reset",
    text: `Reset token: ${reset.rawToken}`,
  });

  const body = {
    ok: true,
    message: generic.message,
    emailDelivery: mail.emailDelivery,
  };
  if (canExposeDevTokens()) body.devPasswordResetToken = reset.rawToken;
  return res.json(body);
});

// POST /auth/reset-password { token, newPassword }
router.post("/reset-password", authRecoveryLimiter, async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== "string" || !token) {
    return res.status(400).json({ error: "token is required" });
  }
  const strength = validatePasswordStrength(req.body?.newPassword);
  if (!strength.ok) return res.status(400).json({ error: strength.error });

  const tokenHash = hashToken(token);
  const { rows } = await pool.query(
    `
    SELECT token_id, user_id, expires_at, used_at
    FROM email_tokens
    WHERE token_hash = $1 AND purpose = 'password_reset'
    `,
    [tokenHash],
  );
  const row = rows[0];
  if (!row || row.used_at || new Date(row.expires_at) <= new Date()) {
    return res.status(400).json({ error: "Invalid or expired token" });
  }

  const passwordHash = await hashPassword(req.body.newPassword);
  await pool.query(`UPDATE email_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_id = $1`, [
    row.token_id,
  ]);
  await pool.query(
    `UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2`,
    [passwordHash, row.user_id],
  );
  await pool.query(
    `UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL`,
    [row.user_id],
  );
  return res.json({ ok: true });
});

export default router;
