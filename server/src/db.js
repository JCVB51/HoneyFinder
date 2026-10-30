// ---------------------------------------------------------------
// Database connection pool.
//
// new Pool() with no arguments reads PGHOST, PGPORT, PGDATABASE,
// PGUSER, and PGPASSWORD from the environment (loaded from .env).
// That keeps credentials out of the code: switching from the local
// database to bender is a config change, not a code change.
//
// A pool keeps a few connections open and reuses them, instead of
// opening a new connection for every API request.
// ---------------------------------------------------------------
import pg from "pg";

export const pool = new pg.Pool();

// If an idle connection drops (e.g. Postgres restarts), log it
// instead of crashing the whole server. The pool reconnects on the
// next query.
pool.on("error", (err) => {
  console.error("Idle database connection error:", err.message);
});
