CREATE TABLE ad_briefs (
  id UUID PRIMARY KEY,
  business_name TEXT NOT NULL,
  email TEXT NOT NULL,
  description TEXT NOT NULL,
  audience TEXT NOT NULL,
  style TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ
);

CREATE TABLE ad_brief_files (
  id UUID PRIMARY KEY,
  brief_id UUID NOT NULL REFERENCES ad_briefs(id) ON DELETE CASCADE,
  blob_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ad_brief_files_brief_id_idx ON ad_brief_files (brief_id);
CREATE INDEX ad_briefs_status_created_at_idx ON ad_briefs (status, created_at DESC);
