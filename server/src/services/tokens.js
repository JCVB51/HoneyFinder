import crypto from "node:crypto";

/** Opaque token for cookies / Bearer; store only the SHA-256 hex hash. */
export function createOpaqueToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}
