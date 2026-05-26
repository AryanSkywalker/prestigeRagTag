import postgres from "postgres";

// Lazy connection so the API still boots without a running DB.
// Real value: during early dev (no Docker yet) you can hit /health and routes
// that don't touch the DB. Routes that DO touch the DB will throw a clear
// "database not configured" error instead of silently doing the wrong thing.

let _sql: ReturnType<typeof postgres> | null = null;

export function db() {
  if (_sql) return _sql;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy apps/api/.env.example to apps/api/.env, " +
        "then run `pnpm db:start` (requires Docker) to boot local Supabase.",
    );
  }
  _sql = postgres(url, {
    // Keep the pool small in dev; tune later when load matters.
    max: 5,
    idle_timeout: 20,
    connect_timeout: 5,
  });
  return _sql;
}

export type Sql = ReturnType<typeof db>;
