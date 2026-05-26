-- Add 'position_stake' to ledger_entry_type.
--
-- Semantics: when a user takes a position, we INSERT a `-stake` row of type
-- 'position_stake' into the ledger. On resolution:
--   - winners get a `prediction_win` credit = full payout (which includes
--     their original stake plus winnings from the losing pool)
--   - losers get nothing further (their stake was already debited)
-- This preserves the invariant: balance = SUM(ledger.amount).

alter type ledger_entry_type add value if not exists 'position_stake';
