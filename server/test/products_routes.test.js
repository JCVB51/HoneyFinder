import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import productsRouter from "../src/routes/products.js";

/**
 * Regression: GET /products/mine/list must not be captured by /:sellerId/:slug
 * (which previously returned 400 "Invalid product path" for sellerId="mine").
 * Without a session, the owned-catalog route should require auth (401), not
 * treat "mine" as a seller id.
 */
describe("products route order", () => {
  it("routes GET /mine/list to the owned catalog (401 without auth), not public path validation", async () => {
    const app = express();
    app.use((req, _res, next) => {
      req.user = null;
      next();
    });
    app.use("/products", productsRouter);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();

    try {
      const res = await fetch(`http://127.0.0.1:${port}/products/mine/list`);
      const body = await res.json();
      assert.equal(res.status, 401, `expected 401 auth challenge, got ${res.status}`);
      assert.equal(body.error, "Authentication required");
      assert.notEqual(body.error, "Invalid product path");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it("still rejects a non-numeric public product path with Invalid product path", async () => {
    const app = express();
    app.use("/products", productsRouter);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();

    try {
      const res = await fetch(`http://127.0.0.1:${port}/products/not-a-id/some-slug`);
      const body = await res.json();
      assert.equal(res.status, 400);
      assert.equal(body.error, "Invalid product path");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
