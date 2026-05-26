// Domain types mirror the schema in prestige_design_doc.html §07.
// Treat this file as the single source of truth shared by web + api.

export type UUID = string;
export type Timestamp = string; // ISO 8601

export type MarketCategory =
  | "cricket"
  | "election"
  | "market"
  | "entertainment"
  | "macro";

export type MarketStatus = "open" | "closed" | "resolved" | "void";

export type LedgerEntryType =
  | "signup"
  | "position_stake" // debit when a position is opened; see add_position_stake_ledger_type migration
  | "prediction_win"
  | "prediction_loss"
  | "prestige_purchase"
  | "prestige_earn"
  | "decay"
  | "admin";

export interface User {
  id: UUID;
  username: string;
  phone: string | null;
  created_at: Timestamp;
  last_active: Timestamp;
  // Calibration score. Lower is better. Computed, not stored raw.
  brier_score: number | null;
}

export interface Market {
  id: UUID;
  question: string;
  category: MarketCategory;
  // Mandatory at creation (URL or rule).
  resolution_source: string;
  resolves_at: Timestamp;
  status: MarketStatus;
  // null until resolved; true = YES won.
  outcome: boolean | null;
  yes_pool: number;
  no_pool: number;
}

export interface Position {
  id: UUID;
  user_id: UUID;
  market_id: UUID;
  side: boolean; // true = YES
  stake: number; // min 10
  created_at: Timestamp;
}

export interface PrestigeReport {
  id: UUID;
  author_id: UUID;
  market_id: UUID;
  body: string; // markdown, max 5000 chars
  price_pts: number; // 50–2000
  avg_reasoning_score: number | null;
  purchase_count: number;
}

export interface PrestigeRating {
  id: UUID;
  report_id: UUID;
  rater_id: UUID;
  outcome_score: 0 | 1;
  reasoning_score: 1 | 2 | 3 | 4 | 5;
  comment: string | null;
}

// Append-only. Balance is always SUM(amount) — never store a denormalised balance.
export interface LedgerEntry {
  id: number; // bigserial
  user_id: UUID;
  amount: number; // signed; positive = credit
  type: LedgerEntryType;
  ref_id: UUID | null; // market_id or report_id depending on type
  created_at: Timestamp;
}
