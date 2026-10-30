// ---------------------------------------------------------------
// Input validation, kept separate from the routes so it can be
// unit-tested without a database (see test/validate.test.js).
//
// Rule: never trust the client. Anyone can call the API directly
// with any query string, not just our app (SRS 24.3, 27.4).
// ---------------------------------------------------------------

export const DEFAULT_MILES = 10;
export const MAX_MILES = 100;

/**
 * Validates the query string for GET /sellers/near.
 * Returns { ok: true, zip, miles } or { ok: false, error }.
 */
export function parseNearQuery(query) {
  const { zip, miles } = query;

  // typeof check also rejects repeated params (?zip=1&zip=2),
  // which Express turns into an array.
  if (typeof zip !== "string" || !/^\d{5}$/.test(zip)) {
    return { ok: false, error: "zip must be a 5-digit ZIP code" };
  }

  // Radius is optional; default to 10 miles.
  if (miles === undefined) {
    return { ok: true, zip, miles: DEFAULT_MILES };
  }

  const radius = typeof miles === "string" ? Number(miles) : NaN;
  if (!Number.isFinite(radius) || radius <= 0 || radius > MAX_MILES) {
    return { ok: false, error: `miles must be a number greater than 0 and at most ${MAX_MILES}` };
  }

  return { ok: true, zip, miles: radius };
}
