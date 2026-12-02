
// Input validation, kept separate from the routes so it can be unit-tested without a database.
// Rule: never trust the client (SRS 24.3, 27.4).

export const DEFAULT_MILES = 10;
export const MAX_MILES = 100;

export function parseNearQuery(query) {
  const { zip, miles } = query;

  if (typeof zip !== "string" || !/^\d{5}$/.test(zip)) {
    return { ok: false, error: "zip must be a 5-digit ZIP code" };
  }

  if (miles === undefined) {
    return { ok: true, zip, miles: DEFAULT_MILES };
  }

  const radius = typeof miles === "string" ? Number(miles) : NaN;
  if (!Number.isFinite(radius) || radius <= 0 || radius > MAX_MILES) {
    return { ok: false, error: `miles must be a number greater than 0 and at most ${MAX_MILES}` };
  }

  return { ok: true, zip, miles: radius };
}

export function parseEmail(value) {
  if (typeof value !== "string") return { ok: false, error: "email is required" };
  const email = value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 255) {
    return { ok: false, error: "email is invalid" };
  }
  return { ok: true, email };
}

export function parseDisplayName(value) {
  if (typeof value !== "string") return { ok: false, error: "displayName is required" };
  const displayName = value.trim();
  if (displayName.length < 2 || displayName.length > 120) {
    return { ok: false, error: "displayName must be 2–120 characters" };
  }
  return { ok: true, displayName };
}

export function parseRegisterRole(value) {
  if (value === undefined || value === null || value === "") {
    return { ok: true, role: "consumer" };
  }
  if (value !== "consumer" && value !== "seller") {
    return { ok: false, error: "role must be consumer or seller" };
  }
  return { ok: true, role: value };
}

export function parseZipOptional(value) {
  if (value === undefined || value === null || value === "") {
    return { ok: true, zip: null };
  }
  if (typeof value !== "string" || !/^\d{5}$/.test(value)) {
    return { ok: false, error: "zip must be a 5-digit ZIP code" };
  }
  return { ok: true, zip: value };
}

export function parseSlug(value) {
  if (typeof value !== "string") return { ok: false, error: "slug is required" };
  const slug = value.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) {
    return { ok: false, error: "slug must be lowercase letters, numbers, and hyphens" };
  }
  return { ok: true, slug };
}

export function parseRating(value) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    return { ok: false, error: "rating must be an integer from 1 to 5" };
  }
  return { ok: true, rating: n };
}

export function parseSellerStatus(value) {
  const allowed = ["draft", "pending_review", "approved", "rejected", "suspended"];
  if (!allowed.includes(value)) {
    return { ok: false, error: `status must be one of: ${allowed.join(", ")}` };
  }
  return { ok: true, status: value };
}

export function parseProductStatus(value) {
  const allowed = ["draft", "published", "archived"];
  if (!allowed.includes(value)) {
    return { ok: false, error: `status must be one of: ${allowed.join(", ")}` };
  }
  return { ok: true, status: value };
}
