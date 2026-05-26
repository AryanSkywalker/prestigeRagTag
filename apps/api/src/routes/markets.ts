import { Hono, type Context } from "hono";
import { z } from "zod";

import { getOdds } from "@prestige/shared/amm";
import type { Market } from "@prestige/shared/domain";

import { db } from "../db.js";

export const marketsRouter = new Hono();

const uuidParam = z.string().uuid();

const listQuery = z.object({
  category: z
    .enum(["cricket", "election", "market", "entertainment", "macro"])
    .optional(),
  limit: z.coerce.number().int().positive().max(100).default(50),
});

// GET /markets — open markets, soonest-to-resolve first.
marketsRouter.get("/", async (c) => {
  const parsed = listQuery.safeParse({
    category: c.req.query("category"),
    limit: c.req.query("limit"),
  });
  if (!parsed.success) {
    return c.json({ error: "invalid query", issues: parsed.error.issues }, 400);
  }
  const { category, limit } = parsed.data;

  try {
    const sql = db();
    const rows = category
      ? await sql<Market[]>`
          select id, question, category, resolution_source, resolves_at,
                 status, outcome, yes_pool, no_pool
          from markets
          where status = 'open' and category = ${category}
          order by resolves_at asc
          limit ${limit}
        `
      : await sql<Market[]>`
          select id, question, category, resolution_source, resolves_at,
                 status, outcome, yes_pool, no_pool
          from markets
          where status = 'open'
          order by resolves_at asc
          limit ${limit}
        `;
    return c.json({ markets: rows });
  } catch (err) {
    return dbErrorResponse(c, err);
  }
});

// GET /markets/:id
marketsRouter.get("/:id", async (c) => {
  const id = uuidParam.safeParse(c.req.param("id"));
  if (!id.success) return c.json({ error: "invalid market id" }, 400);

  try {
    const sql = db();
    const rows = await sql<Market[]>`
      select id, question, category, resolution_source, resolves_at,
             status, outcome, yes_pool, no_pool
      from markets
      where id = ${id.data}
      limit 1
    `;
    const market = rows[0];
    if (!market) return c.json({ error: "market not found" }, 404);
    return c.json({ market });
  } catch (err) {
    return dbErrorResponse(c, err);
  }
});

// GET /markets/:id/odds — pure AMM over current pools.
marketsRouter.get("/:id/odds", async (c) => {
  const id = uuidParam.safeParse(c.req.param("id"));
  if (!id.success) return c.json({ error: "invalid market id" }, 400);

  try {
    const sql = db();
    const rows = await sql<{ yes_pool: number; no_pool: number }[]>`
      select yes_pool, no_pool from markets where id = ${id.data} limit 1
    `;
    const pools = rows[0];
    if (!pools) return c.json({ error: "market not found" }, 404);
    return c.json({ id: id.data, odds: getOdds(pools.yes_pool, pools.no_pool) });
  } catch (err) {
    return dbErrorResponse(c, err);
  }
});

// POST /markets/:id/positions
// Transactional. All of these must succeed together or none does:
//   1. user row locked for the duration of the tx (serialises this user's stakes)
//   2. balance (SUM ledger) >= stake
//   3. market is open and not past resolves_at
//   4. position row inserted
//   5. market pool incremented on the chosen side
//   6. ledger row inserted as a -stake debit of type 'position_stake'
const positionBody = z.object({
  // TODO(auth): replace with user_id from JWT (Supabase Auth middleware).
  user_id: z.string().uuid(),
  side: z.boolean(),
  stake: z.number().int().min(10),
});

class PositionError extends Error {
  constructor(public status: 400 | 402 | 404 | 409, message: string) {
    super(message);
  }
}

marketsRouter.post("/:id/positions", async (c) => {
  const marketId = uuidParam.safeParse(c.req.param("id"));
  if (!marketId.success) return c.json({ error: "invalid market id" }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid JSON body" }, 400);
  }
  const parsed = positionBody.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "invalid body", issues: parsed.error.issues }, 400);
  }
  const { user_id, side, stake } = parsed.data;

  try {
    const sql = db();
    const result = await sql.begin(async (tx) => {
      // 1. Serialise concurrent stakes from this user.
      const userRows = await tx<{ id: string }[]>`
        select id from users where id = ${user_id} for update
      `;
      if (!userRows[0]) throw new PositionError(404, "user not found");

      // 2. Balance check.
      const balRows = await tx<{ balance: number }[]>`
        select coalesce(sum(amount), 0)::int as balance
        from ledger where user_id = ${user_id}
      `;
      const balance = balRows[0]?.balance ?? 0;
      if (balance < stake) {
        throw new PositionError(402, "insufficient balance");
      }

      // 3 + 5. Atomic guard + pool update. If 0 rows return, the market
      //         is either missing or no longer open.
      const updated = await tx<{ id: string; yes_pool: number; no_pool: number }[]>`
        update markets
        set yes_pool = yes_pool + ${side ? stake : 0},
            no_pool  = no_pool  + ${side ? 0 : stake}
        where id = ${marketId.data}
          and status = 'open'
          and resolves_at > now()
        returning id, yes_pool, no_pool
      `;
      if (!updated[0]) {
        const exists = await tx<{ id: string }[]>`
          select id from markets where id = ${marketId.data}
        `;
        if (!exists[0]) throw new PositionError(404, "market not found");
        throw new PositionError(409, "market not open");
      }

      // 4. Insert the position.
      const posRows = await tx<{ id: string; created_at: string }[]>`
        insert into positions (user_id, market_id, side, stake)
        values (${user_id}, ${marketId.data}, ${side}, ${stake})
        returning id, created_at
      `;
      const position = posRows[0]!;

      // 6. Debit ledger.
      await tx`
        insert into ledger (user_id, amount, type, ref_id)
        values (${user_id}, ${-stake}, 'position_stake', ${marketId.data})
      `;

      return {
        position_id: position.id,
        new_balance: balance - stake,
        yes_pool: updated[0].yes_pool,
        no_pool: updated[0].no_pool,
      };
    });

    return c.json({
      accepted: true,
      ...result,
      odds: getOdds(result.yes_pool, result.no_pool),
    });
  } catch (err) {
    if (err instanceof PositionError) {
      return c.json({ error: err.message }, err.status);
    }
    return dbErrorResponse(c, err);
  }
});

function dbErrorResponse(c: Context, err: unknown) {
  const message = err instanceof Error ? err.message : "database error";
  console.error("[markets]", message);
  // Surface "DATABASE_URL not set" so the failure mode during early dev
  // (no Docker) is obvious. Hide every other DB error from the wire.
  const isConfigError = message.includes("DATABASE_URL");
  return c.json({ error: isConfigError ? message : "database error" }, 500);
}
