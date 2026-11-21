BEGIN;

ALTER TABLE expenses DROP CONSTRAINT IF EXISTS expenses_split_method_check;
ALTER TABLE expenses ADD CONSTRAINT expenses_split_method_check
  CHECK (split_method IN ('equal', 'exact', 'ratio'));

ALTER TABLE expense_shares
  ADD COLUMN IF NOT EXISTS ratio_weight integer CHECK (ratio_weight BETWEEN 1 AND 1000000);

COMMIT;
