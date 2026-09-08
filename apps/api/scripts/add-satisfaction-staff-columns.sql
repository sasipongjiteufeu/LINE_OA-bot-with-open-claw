-- Apply once before deploying the API when MYSQL_SYNCHRONIZE=false.
-- Existing evaluations retain NULL attribution; staff_name snapshots the name
-- at submission so renaming or deleting an account does not erase attribution.
ALTER TABLE satisfaction_feedback
  ADD COLUMN staff_id VARCHAR(36) NULL,
  ADD COLUMN staff_name VARCHAR(255) NULL;
