import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assertSafeConfig, canExposeDevTokens } from "../src/config.js";
import {
  getEmailDeliveryStatus,
  getImageStorageStatus,
} from "../src/services/capabilities.js";
import {
  browserOriginFromRequest,
  hasBearerAuthorization,
  isAllowedBrowserOrigin,
  csrfProtect,
} from "../src/middleware/csrf.js";
import { buildSessionPayload, wantsMobileBearer } from "../src/routes/auth.js";
import { config } from "../src/config.js";

function baseCfg(overrides = {}) {
  return {
    isProd: false,
    nodeEnv: "development",
    authDevExposeTokensFlag: false,
    emailEnabled: false,
    imageStorageConfigured: false,
    ...overrides,
  };
}

describe("canExposeDevTokens", () => {
  it("allows tokens only in development with the flag enabled", () => {
    assert.equal(
      canExposeDevTokens(baseCfg({ nodeEnv: "development", authDevExposeTokensFlag: true })),
      true,
    );
  });

  it("never allows tokens in production even if the flag is true", () => {
    assert.equal(
      canExposeDevTokens(
        baseCfg({ nodeEnv: "production", isProd: true, authDevExposeTokensFlag: true }),
      ),
      false,
    );
  });

  it("denies tokens when NODE_ENV is not development", () => {
    assert.equal(
      canExposeDevTokens(baseCfg({ nodeEnv: "test", authDevExposeTokensFlag: true })),
      false,
    );
  });
});

describe("assertSafeConfig", () => {
  it("fails production startup when AUTH_DEV_EXPOSE_TOKENS is enabled", () => {
    assert.throws(
      () =>
        assertSafeConfig(
          baseCfg({ isProd: true, nodeEnv: "production", authDevExposeTokensFlag: true }),
        ),
      /AUTH_DEV_EXPOSE_TOKENS/,
    );
  });

  it("fails when EMAIL_ENABLED without a working adapter", () => {
    assert.throws(() => assertSafeConfig(baseCfg({ emailEnabled: true })), /EMAIL_ENABLED/);
  });

  it("fails when IMAGE_STORAGE_CONFIGURED without a working adapter", () => {
    assert.throws(
      () => assertSafeConfig(baseCfg({ imageStorageConfigured: true })),
      /IMAGE_STORAGE_CONFIGURED/,
    );
  });

  it("allows a safe development configuration", () => {
    assert.doesNotThrow(() => assertSafeConfig(baseCfg()));
  });
});

describe("capability honesty", () => {
  it("reports email not_configured when disabled", () => {
    assert.equal(getEmailDeliveryStatus(baseCfg()), "not_configured");
  });

  it("reports email not_implemented when enabled without adapter", () => {
    assert.equal(getEmailDeliveryStatus(baseCfg({ emailEnabled: true })), "not_implemented");
  });

  it("reports image storage not_configured when disabled", () => {
    assert.equal(getImageStorageStatus(baseCfg()), "not_configured");
  });
});

describe("session payload web vs mobile", () => {
  const session = {
    rawToken: "secret-token-value",
    expiresAt: new Date("2030-01-01T00:00:00.000Z"),
  };

  it("omits raw token for web cookie delivery", () => {
    const payload = buildSessionPayload(session, { includeBearer: false });
    assert.equal(payload.delivery, "cookie");
    assert.equal("token" in payload, false);
    assert.ok(payload.expiresAt);
  });

  it("includes bearer token only for mobile delivery", () => {
    const payload = buildSessionPayload(session, { includeBearer: true });
    assert.equal(payload.delivery, "bearer");
    assert.equal(payload.token, "secret-token-value");
  });

  it("detects mobile client header/body", () => {
    assert.equal(
      wantsMobileBearer({
        get: (name) => (name === "x-honeyfinder-client" ? "mobile" : undefined),
        body: {},
      }),
      true,
    );
    assert.equal(
      wantsMobileBearer({ get: () => undefined, body: { client: "mobile" } }),
      true,
    );
    assert.equal(
      wantsMobileBearer({ get: () => undefined, body: {} }),
      false,
    );
  });
});

describe("CSRF helpers", () => {
  it("accepts allowed browser origins", () => {
    assert.equal(isAllowedBrowserOrigin("http://127.0.0.1:5173"), true);
    assert.equal(isAllowedBrowserOrigin("https://evil.example"), false);
    assert.equal(isAllowedBrowserOrigin(null), false);
  });

  it("derives origin from Referer when Origin is missing", () => {
    const req = {
      get(name) {
        if (name === "origin") return undefined;
        if (name === "referer") return "http://localhost:5174/account";
        return undefined;
      },
    };
    assert.equal(browserOriginFromRequest(req), "http://localhost:5174");
  });

  it("detects bearer authorization", () => {
    assert.equal(
      hasBearerAuthorization({ get: () => "Bearer abc" }),
      true,
    );
    assert.equal(hasBearerAuthorization({ get: () => undefined }), false);
  });

  it("rejects cookie mutations without an allowed Origin", () => {
    const req = {
      method: "POST",
      get() {
        return undefined;
      },
    };
    let status = null;
    let body = null;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    };
    let nextCalled = false;
    csrfProtect(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(status, 403);
    assert.match(body.error, /CSRF/);
  });

  it("allows cookie mutations from an allowed Origin", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "origin") return "http://127.0.0.1:5173";
        return undefined;
      },
    };
    let nextCalled = false;
    csrfProtect(req, { status() { return this; }, json() { return this; } }, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it("skips CSRF for bearer-authenticated requests", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "authorization") return "Bearer mobile-token";
        return undefined;
      },
      cookies: {},
    };
    let nextCalled = false;
    csrfProtect(req, { status() { return this; }, json() { return this; } }, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it("rejects cross-origin cookie request even with X-HoneyFinder-Client: mobile", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "origin") return "https://evil.example";
        if (name === "x-honeyfinder-client") return "mobile";
        if (name === "authorization") return undefined;
        return undefined;
      },
      cookies: { [config.sessionCookieName]: "cookie-session-token" },
      body: {},
    };
    let status = null;
    let body = null;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    };
    let nextCalled = false;
    csrfProtect(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(status, 403);
    assert.match(body.error, /CSRF/);
  });

  it("rejects cross-origin cookie request even with client=mobile in body", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "origin") return "https://evil.example";
        return undefined;
      },
      cookies: { [config.sessionCookieName]: "cookie-session-token" },
      body: { client: "mobile" },
    };
    let status = null;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json() {
        return this;
      },
    };
    let nextCalled = false;
    csrfProtect(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(status, 403);
  });

  it("allows Bearer requests without Origin even if a session cookie is also present", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "authorization") return "Bearer mobile-token";
        if (name === "x-honeyfinder-client") return "mobile";
        return undefined;
      },
      cookies: { [config.sessionCookieName]: "cookie-session-token" },
      body: { client: "mobile" },
    };
    let nextCalled = false;
    csrfProtect(req, { status() { return this; }, json() { return this; } }, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });

  it("rejects disallowed browser Origin", () => {
    const req = {
      method: "POST",
      get(name) {
        if (name === "origin") return "https://evil.example";
        return undefined;
      },
    };
    let status = null;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json() {
        return this;
      },
    };
    let nextCalled = false;
    csrfProtect(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(status, 403);
  });

  it("skips CSRF for safe methods", () => {
    const req = { method: "GET", get() { return undefined; } };
    let nextCalled = false;
    csrfProtect(req, {}, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });
});
