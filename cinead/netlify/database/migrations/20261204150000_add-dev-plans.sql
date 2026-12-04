-- When each dev account's free plan started. Its ad allowance renews every
-- month on the same day and time, counted from this moment.
CREATE TABLE dev_plans (
  user_id TEXT PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
