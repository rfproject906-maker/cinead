-- A dev plan's start was recorded the first time the account was loaded, which
-- could be after the account had already made ads. Those earlier ads then fell
-- outside the billing period and weren't counted. Move each dev plan's start
-- back to the account's first ad, so every ad it has made is counted.
UPDATE dev_plans AS d
SET started_at = first_ad.created_at
FROM (
  SELECT user_id, MIN(created_at) AS created_at
  FROM ad_videos
  GROUP BY user_id
) AS first_ad
WHERE first_ad.user_id = d.user_id
  AND first_ad.created_at < d.started_at;
