ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS share_budget_limit boolean NOT NULL DEFAULT false;
