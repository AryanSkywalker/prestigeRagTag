// Constant-product AMM (design doc §06). Pure functions only — no DB, no IO.
// Keep this module deterministic so it's trivially unit-testable.

export interface Odds {
  yes_prob: number;
  no_prob: number;
  yes_payout_multiplier: number;
  no_payout_multiplier: number;
}

export function getOdds(yes_pool: number, no_pool: number): Odds {
  const total = yes_pool + no_pool;
  if (total <= 0) {
    return {
      yes_prob: 0.5,
      no_prob: 0.5,
      yes_payout_multiplier: 1,
      no_payout_multiplier: 1,
    };
  }
  return {
    yes_prob: yes_pool / total,
    no_prob: no_pool / total,
    yes_payout_multiplier: total / Math.max(yes_pool, 1),
    no_payout_multiplier: total / Math.max(no_pool, 1),
  };
}

// On resolution: each winner gets (their_stake / winning_pool) * total_pool.
// Sum across winners equals total_pool exactly when arithmetic is integer-safe.
export function computePayout(
  user_stake: number,
  winning_pool: number,
  total_pool: number,
): number {
  if (winning_pool <= 0) return 0;
  return Math.floor((user_stake / winning_pool) * total_pool);
}
