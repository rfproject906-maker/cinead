-- Briefs now belong to a logged-in account and carry the chosen video format.
ALTER TABLE ad_briefs ADD COLUMN user_id TEXT;
ALTER TABLE ad_briefs ADD COLUMN aspect_ratio TEXT NOT NULL DEFAULT '16:9';
CREATE INDEX ad_briefs_user_id_idx ON ad_briefs (user_id, created_at DESC);

-- Stripe subscriptions linked to a Netlify Identity user.
CREATE TABLE subscriptions (
  stripe_subscription_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stripe_customer_id TEXT,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX subscriptions_user_id_idx ON subscriptions (user_id, created_at DESC);

-- Videos generated with fal.ai. The finished file is kept in Netlify Blobs.
CREATE TABLE ad_videos (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  brief_id UUID NOT NULL REFERENCES ad_briefs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  model TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  fal_request_id TEXT,
  fal_status_url TEXT,
  fal_response_url TEXT,
  video_blob_key TEXT,
  video_size_bytes BIGINT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX ad_videos_user_id_created_at_idx ON ad_videos (user_id, created_at DESC);
CREATE INDEX ad_videos_status_idx ON ad_videos (status);
