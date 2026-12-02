# HoneyFinder API

Express + PostgreSQL API for the web and mobile clients. Apps never connect to PostgreSQL directly.

## Auth model

- Opaque session tokens (32 random bytes, `base64url`).
- Server stores **SHA-256 hex** of the token in `sessions.token_hash` (never the raw token).
- Delivery:
  - **Browser (web):** `httpOnly` cookie `hf_session` (`SameSite=Lax`). Login/register JSON **never** includes the raw session token. The Vite app uses `credentials: 'include'` and does not store a bearer token in memory or `localStorage`.
  - **Native mobile:** send `X-HoneyFinder-Client: mobile` (or `client: "mobile"` in the body) on login/register to receive `session.token` + `delivery: "bearer"`. Subsequent requests use `Authorization: Bearer <token>`.
- Invalid or expired cookies presented by the browser are cleared (`Set-Cookie` expire).
- Passwords are hashed with **bcrypt**. Plaintext passwords are never logged or returned.
- Public registration allows `consumer` or `seller` only — **never** `admin`.

## CSRF (cookie sessions)

State-changing requests without a Bearer token must present an `Origin` (or `Referer`) in `CORS_ORIGINS`. This covers the Vite same-origin `/api` proxy and configured production web origins.

Skipped for:

- Safe methods (`GET` / `HEAD` / `OPTIONS`)
- `Authorization: Bearer …` (mobile sessions)

`X-HoneyFinder-Client: mobile` / `client=mobile` only control whether login/register returns a bearer token in JSON. They do **not** bypass CSRF. Cookie-authenticated browser requests always need an allowed Origin/Referer.

## Email & storage limitations

| Integration | Env | Behavior when unset |
|-------------|-----|---------------------|
| Email | `EMAIL_ENABLED`, `SMTP_URL`, `EMAIL_FROM` | `/health` and auth responses report `emailDelivery: "not_configured"`. Startup **fails** if `EMAIL_ENABLED=true` without a working transport adapter. |
| Image binary upload | `IMAGE_STORAGE_CONFIGURED` | `/health` reports `imageStorage: "not_configured"`. Multipart uploads return `503`. External URL **metadata** can still be stored. Startup **fails** if the flag is true without a working adapter. |
| Maps | — | API returns coordinates only. No map provider key is required or claimed. |

Dev-only: `AUTH_DEV_EXPOSE_TOKENS=true` may include one-time verify/reset tokens in JSON **only** when `NODE_ENV` is exactly `development`. Production startup **fails** if that flag is enabled.

## Existing geo endpoints (compatible)

### `GET /health`

```json
{ "status": "ok", "database": "ok", "emailDelivery": "not_configured", "imageStorage": "not_configured" }
```

Capability values are `not_configured` | `not_implemented` | `available`. A service is never reported available merely because an enable flag is true.

### `GET /sellers`

Active **and** `status = 'approved'` sellers. Fields: `id`, `name`, `zip`, `lat`, `lng`. **Never** `contact_email` or approval `status`.

### `GET /sellers/near?zip=93301&miles=25`

Same public filter + `miles`. Invalid ZIP → `404`. Invalid miles → `400`.

## Auth

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `/auth/register` | no | Body: `email`, `password`, `displayName`, `role` (`consumer`\|`seller`). Sellers also need `zip`. |
| POST | `/auth/login` | no | Rate-limited. Generic `401` on failure. Web: cookie only. Mobile: bearer in JSON when opted in. |
| POST | `/auth/logout` | yes | Revokes session + clears cookie. |
| GET | `/auth/me` | yes | Current user (+ seller summary when present). |
| POST | `/auth/change-password` | yes | |
| POST | `/auth/deactivate` | yes | Not for admins. |
| POST | `/auth/request-email-verification` | yes | |
| POST | `/auth/verify-email` | no | `{ "token" }` |
| POST | `/auth/forgot-password` | no | Always generic; reports `emailDelivery`. |
| POST | `/auth/reset-password` | no | `{ "token", "newPassword" }` |

## Sellers

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/sellers/:id` | no | Public detail + description/phone/website when approved+active. No contact email. No approval status field. |
| GET | `/sellers/:id/products` | no | Published products only. |
| GET/PATCH | `/sellers/me` | seller/admin | Private workspace profile (includes contact email for owner). |
| POST | `/sellers/me/submit` | seller/admin | `draft`/`rejected` → `pending_review`. |

Seller statuses: `draft`, `pending_review`, `approved`, `rejected`, `suspended`.

Publishing a product requires `seller.status === 'approved'`; otherwise the API returns `409`.

## Products & QR

| Method | Path | Auth |
|--------|------|------|
| GET | `/products/:sellerId/:slug` | no (published + approved seller) |
| GET | `/products/by-code/:publicCode` | no |
| GET | `/qr/:publicCode` | no |
| GET | `/products/mine/list` | seller |
| POST | `/products/mine` | seller |
| PATCH | `/products/mine/:productId` | seller |
| POST | `/products/mine/:productId/images` | seller (URL metadata only unless storage configured) |

Origin fields always carry a seller-provided disclaimer in responses.

## Account (consumer)

Favorites, reviews (1–5, one per target), reports, notifications, notification preferences under `/account/...` (auth required). Pagination via `page` & `limit`.

## Admin (`role=admin` only)

| Path | Purpose |
|------|---------|
| `GET /admin/seller-applications` | Queue by status (default `pending_review`) |
| `POST /admin/sellers/:id/status` | Approve/reject/suspend (`{ status, activate }`) |
| `GET /admin/reports` | Open reports |
| `POST /admin/reports/:id/resolve` | Resolve/dismiss |
| `GET /admin/reviews` + `POST /admin/reviews/:id/moderate` | Moderation |
| `GET /admin/users` + `POST /admin/users/:id/deactivate` | Account management |
| `GET /admin/audit` | Audit history |

No public admin registration route. Create a local admin with `npm run seed:dev-users`.

## Errors

Consistent JSON: `{ "error": "message" }` with `400` / `401` / `403` / `404` / `409` / `500` / `503` as appropriate.

## Tests

- Unit tests (`npm test` in `server/`) do **not** require PostgreSQL.
- Integration tests (when enabled) must use a dedicated database named **`honeyfinder_test`** only. See `database/README.md`. The harness refuses `honeyfinder` and any other database name. Do not grant `CREATEDB` to the application role.
