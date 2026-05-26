# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository state

pnpm monorepo, scaffolded but mostly unimplemented. The design doc (`prestige_design_doc.html`) is still the source of truth for product, stack, and schema decisions — code should be checked against it, not the other way around.

```
apps/
  web/    Next.js 14 (App Router), Tailwind, shadcn-style Button, React Query + Zustand wired
  api/    Hono on Node, placeholder routers for /markets /prestige /users
packages/
  shared/ domain types (matches §07) + pure AMM module (matches §06). No IO here.
supabase/
  config.toml + migrations/  Initial schema migration written; needs Docker + `pnpm db:start` to apply
```

Most route handlers return `{ note: "not yet wired to Supabase" }` or `501` — the scaffold is real but the business logic is not. The AMM module in `packages/shared/src/amm.ts` is the one piece of real business logic and should stay pure (no DB, no fetch).

## Commands

From the repo root:

- `pnpm install` — install all workspace deps
- `pnpm dev` — runs `dev` in every workspace package in parallel (web on :3000, api on :8787)
- `pnpm build` / `pnpm typecheck` / `pnpm lint` — recursive across the workspace
- `pnpm db:start` — boots local Supabase via Docker (**Docker not yet installed on this machine** — `db:start` will fail until it is)
- `pnpm db:reset` — drops and re-applies all migrations against the local DB
- `pnpm db:new <name>` — creates a timestamped migration file under `supabase/migrations/`

Per-app:

- `pnpm --filter @prestige/web dev` / `pnpm --filter @prestige/api dev` — run one app
- `pnpm --filter @prestige/web build` — production build for just the web app

## What "The Prestige" is

A **zero-money prediction market** for Indian events (cricket, elections, Sensex, Bollywood, geopolitics). Users stake virtual points on yes/no markets; the differentiating feature is the **Prestige mechanic** — a knowledge-monetisation layer where users with a winning, sufficiently-staked position can sell paywalled reasoning reports for points.

The "zero real money in or out at any layer" property is **load-bearing for legal positioning** (sits outside PROGA 2025, state gambling laws, FEMA, by analogy to NSE's virtual trading simulator). Any feature that would let points acquire monetary value — redemption, P2P transfer, paid entry, cash prizes — breaks this and must be flagged before implementing.

## Planned stack (per design doc §02)

MVP: Next.js 14 (App Router) + Tailwind + shadcn/ui · Zustand + React Query · Hono on Node · Supabase (Postgres + Auth + Realtime + RLS) · Inngest for durable background jobs (resolution, distributions). v2 adds Typesense, Upstash Redis, FCM/OneSignal, PostHog. v3 adds Expo and Metabase.

Architecture is intentionally flat for MVP: monorepo, one API, one DB. The two latency-sensitive paths are **live odds updates** (Supabase Realtime/CDC) and the **leaderboard** (Redis-cached).

## Architectural invariants

These are decisions from the design doc that should not be re-debated without cause:

- **Points ledger is append-only, double-entry.** Balance is computed from `SUM(ledger.amount)` per user — there is no `users.balance` column. This kills race conditions and makes auditing trivial. Never add a denormalised balance field as a "perf optimisation" without a real measurement.
- **AMM pricing is constant-product**: `yes_pool * no_pool = k`. Payout on resolution is `(user_stake / winning_pool) * total_pool`. Keep the pricing module pure and unit-testable.
- **Resolution source is mandatory at market creation.** Markets without a stated resolution source (URL or rule) must not be createable, even by admin.
- **Prestige eligibility gate** (design doc §05): user's position was correct AND market pool ≥ 10,000 pts AND user's stake ≥ 2% of pool → 72h write window. One report per user per market.
- **Prestige split is 80/20** (author/platform). Platform's 20% goes to treasury/burn — it does not become spendable balance for any user.
- **Reasoning score and outcome score are decoupled** on prestige ratings. A wrong call with good reasoning still builds reputation. Do not collapse these into one field.
- **Track records are public and immutable.** Position history cannot be edited or deleted post-hoc; that's the foundation the Prestige paywall's trust rests on.
- **Signup grant is 1,000 pts.** Points are non-transferable; block P2P transfers at the DB layer, not just in the UI.

## Data model anchor

The canonical entities (design doc §07): `users`, `markets`, `positions`, `prestige_reports`, `prestige_ratings`, `ledger`. The `ledger.type` enum is the spine of the economy — extend it deliberately rather than adding bespoke balance-mutation paths. `markets.yes_pool` / `no_pool` are denormalised aggregates of positions and must be updated transactionally with the position insert.

## When implementation begins

- Initialise the Next.js + Hono + Supabase scaffold per §02 before adding feature code; the design doc assumes that shape.
- The legal checklist in §09 should be encoded as enforced constraints (DB checks, RLS policies, ToS-bound product rules) — not as documentation alone.
- Inflation monitoring (§06): signup bonuses and streak rewards mint new points; market settlements are zero-sum within a market. Total-supply telemetry is a v2 expectation but the ledger needs to support it from day one.
