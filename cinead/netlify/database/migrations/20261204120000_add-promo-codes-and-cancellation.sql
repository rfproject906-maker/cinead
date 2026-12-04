-- Subscriptions can be set to end at the close of the current billing period,
-- and remember which promo code (if any) was used to buy them.
ALTER TABLE subscriptions ADD COLUMN cancel_at_period_end BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE subscriptions ADD COLUMN promo_code TEXT;
CREATE INDEX subscriptions_promo_code_idx ON subscriptions (promo_code) WHERE promo_code IS NOT NULL;

-- Promo codes created by dev accounts. Each one maps to a Stripe coupon that
-- takes a percentage off the plan price at checkout.
CREATE TABLE promo_codes (
  code TEXT PRIMARY KEY,
  percent_off INTEGER NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
  duration TEXT NOT NULL CHECK (duration IN ('once', 'forever')),
  max_redemptions INTEGER CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  expires_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT true,
  stripe_coupon_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_by_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX promo_codes_created_at_idx ON promo_codes (created_at DESC);
