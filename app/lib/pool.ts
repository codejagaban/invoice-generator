import { Pool } from "pg";

let instance: Pool | undefined;

/**
 * Opens the pool the first time it is used, not when this file is imported.
 * A build with no DATABASE_URL (a preview deployment, for one) can then
 * finish; only a request that really needs the database fails.
 */
function getPool(): Pool {
  if (instance) return instance;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const isLocalhost = url.includes("localhost") || url.includes("127.0.0.1");

  // Aiven serves a self-signed CA, so it can't be verified against the public
  // bundle. Neon (and other managed providers) use publicly-trusted certs and
  // are verified. This makes the app safe to deploy whether prod still points at
  // Aiven or has already cut over to Neon — no deploy-ordering required.
  const isAiven = url.includes("aivencloud.com");

  instance = new Pool({
    // Strip sslmode from URL — we configure SSL via the ssl option below.
    connectionString: url.replace(/[?&]sslmode=[^&]*/g, ""),
    ssl: isLocalhost ? false : { rejectUnauthorized: !isAiven },
    max: 10,
  });
  return instance;
}

/** Stands in for the pool and hands every call to the real one. */
const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const real = getPool();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export default pool;
