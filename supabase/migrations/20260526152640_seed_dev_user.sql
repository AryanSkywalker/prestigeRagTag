-- Dev seed user so the positions endpoint is testable end-to-end before the
-- real signup flow lands. Fixed UUID + on conflict do nothing → idempotent.
-- The +1000 ledger entry mirrors the signup bonus from §06.

insert into public.users (id, username, phone)
values (
  '11111111-1111-1111-1111-111111111111',
  'devuser',
  null
)
on conflict (id) do nothing;

insert into public.ledger (user_id, amount, type, ref_id)
select
  '11111111-1111-1111-1111-111111111111',
  1000,
  'signup',
  null
where not exists (
  select 1 from public.ledger
  where user_id = '11111111-1111-1111-1111-111111111111' and type = 'signup'
);
