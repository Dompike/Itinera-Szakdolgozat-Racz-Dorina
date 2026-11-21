ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS share_active boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_notes boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_stays boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_budget boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_expiry_days integer CHECK (share_expiry_days IN (7, 30)),
  ADD COLUMN IF NOT EXISTS share_expires_at timestamptz;
