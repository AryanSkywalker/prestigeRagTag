-- The Prestige — initial schema.
-- Mirrors prestige_design_doc.html §07. Read CLAUDE.md before changing invariants
-- (append-only ledger, no balance column, mandatory resolution_source, etc.).

create extension if not exists "pgcrypto";

-- ─── enums ────────────────────────────────────────────────────────────────────

create type market_category as enum (
  'cricket', 'election', 'market', 'entertainment', 'macro'
);

create type market_status as enum (
  'open', 'closed', 'resolved', 'void'
);

create type ledger_entry_type as enum (
  'signup',
  'prediction_win',
  'prediction_loss',
  'prestige_purchase',
  'prestige_earn',
  'decay',
  'admin'
);

-- ─── users ────────────────────────────────────────────────────────────────────
-- TODO(auth): once Supabase Auth is wired, add `references auth.users(id)
-- on delete cascade` back so RLS policies can pivot on auth.uid(). Left off
-- here only because the dev seed pre-dates the signup flow.

create table public.users (
  id           uuid primary key,
  username     text not null unique check (username = lower(username)),
  phone        text,
  created_at   timestamptz not null default now(),
  last_active  timestamptz not null default now()
);

create index users_username_idx on public.users(username);

-- ─── markets ──────────────────────────────────────────────────────────────────
-- yes_pool / no_pool are denormalised aggregates of positions; must be updated
-- in the same transaction as the position insert.

create table public.markets (
  id                 uuid primary key default gen_random_uuid(),
  question           text not null check (length(question) <= 280),
  category           market_category not null,
  resolution_source  text not null check (length(resolution_source) > 0),
  resolves_at        timestamptz not null,
  status             market_status not null default 'open',
  outcome            boolean,
  yes_pool           integer not null default 0 check (yes_pool >= 0),
  no_pool            integer not null default 0 check (no_pool >= 0),
  created_at         timestamptz not null default now()
);

create index markets_status_idx on public.markets(status);
create index markets_category_idx on public.markets(category);
create index markets_resolves_at_idx on public.markets(resolves_at);

-- ─── positions ────────────────────────────────────────────────────────────────
-- Immutable after creation. Min stake 10. One row per stake event (a user can
-- stake multiple times on the same market — each is a separate position).

create table public.positions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  market_id   uuid not null references public.markets(id) on delete cascade,
  side        boolean not null,
  stake       integer not null check (stake >= 10),
  created_at  timestamptz not null default now()
);

create index positions_user_idx on public.positions(user_id);
create index positions_market_idx on public.positions(market_id);

-- ─── prestige_reports ─────────────────────────────────────────────────────────
-- One report per (author, market). Price 50–2000.
-- avg_reasoning_score / purchase_count are denormalised for read perf.

create table public.prestige_reports (
  id                   uuid primary key default gen_random_uuid(),
  author_id            uuid not null references public.users(id) on delete cascade,
  market_id            uuid not null references public.markets(id) on delete cascade,
  body                 text not null check (length(body) <= 5000),
  price_pts            integer not null check (price_pts between 50 and 2000),
  avg_reasoning_score  numeric(3,2),
  purchase_count       integer not null default 0,
  created_at           timestamptz not null default now(),
  unique (author_id, market_id)
);

create index prestige_reports_market_idx on public.prestige_reports(market_id);

-- ─── prestige_unlocks ─────────────────────────────────────────────────────────
-- Tracks which readers have paid to unlock which report. Permanent access once
-- unlocked. Backs the paywall.

create table public.prestige_unlocks (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.prestige_reports(id) on delete cascade,
  reader_id   uuid not null references public.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (report_id, reader_id)
);

-- ─── prestige_ratings ─────────────────────────────────────────────────────────
-- outcome_score and reasoning_score are intentionally separate (design doc §05).
-- A wrong call with rigorous reasoning still earns reputation.

create table public.prestige_ratings (
  id               uuid primary key default gen_random_uuid(),
  report_id        uuid not null references public.prestige_reports(id) on delete cascade,
  rater_id         uuid not null references public.users(id) on delete cascade,
  outcome_score    smallint not null check (outcome_score in (0, 1)),
  reasoning_score  smallint not null check (reasoning_score between 1 and 5),
  comment          text,
  created_at       timestamptz not null default now(),
  unique (report_id, rater_id)
);

-- ─── ledger ───────────────────────────────────────────────────────────────────
-- APPEND-ONLY. Never UPDATE or DELETE a row. Balance = SUM(amount) per user.
-- There is no users.balance column on purpose — see CLAUDE.md.

create table public.ledger (
  id          bigserial primary key,
  user_id     uuid not null references public.users(id) on delete cascade,
  amount      integer not null,
  type        ledger_entry_type not null,
  ref_id      uuid,
  created_at  timestamptz not null default now()
);

create index ledger_user_idx on public.ledger(user_id);
create index ledger_ref_idx on public.ledger(ref_id);

-- Hard-block mutations on the ledger — the only legitimate change is an insert.
create or replace function public.ledger_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'ledger is append-only';
end $$;

create trigger ledger_no_update before update on public.ledger
  for each row execute function public.ledger_immutable();

create trigger ledger_no_delete before delete on public.ledger
  for each row execute function public.ledger_immutable();

-- Convenience view. Use this everywhere a balance is needed.
create view public.user_balances as
  select user_id, coalesce(sum(amount), 0)::bigint as balance
  from public.ledger
  group by user_id;
