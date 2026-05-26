-- Sample markets for local dev. Safe to leave in the migration history —
-- the fixed UUIDs + `on conflict do nothing` make this idempotent. Production
-- environments will simply re-insert these once (then never again).
--
-- These exist so /markets returns data during local dev before the admin
-- market-creation flow is built.

insert into public.markets
  (id, question, category, resolution_source, resolves_at, status, yes_pool, no_pool)
values
  (
    '00000000-0000-0000-0000-000000000001',
    'Will India win the next ODI series against Australia?',
    'cricket',
    'https://www.bcci.tv/international/india/series-results',
    now() + interval '14 days',
    'open',
    4200, 3100
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'Will the Nifty 50 close above 25,000 by end of next month?',
    'macro',
    'https://www.nseindia.com (daily close on the last trading day of the month)',
    now() + interval '30 days',
    'open',
    1800, 5400
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'Will BJP win the next Maharashtra state election?',
    'election',
    'Election Commission of India official result, https://results.eci.gov.in',
    now() + interval '180 days',
    'open',
    6700, 3300
  ),
  (
    '00000000-0000-0000-0000-000000000004',
    'Will the next Shah Rukh Khan release cross ₹500cr nett India?',
    'entertainment',
    'Sacnilk box office tracker, https://www.sacnilk.com',
    now() + interval '90 days',
    'open',
    0, 0
  )
on conflict (id) do nothing;
