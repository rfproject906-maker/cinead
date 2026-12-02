import { AD_DURATION_SECONDS, START_FRAME_TYPES } from "../../../shared/ads.js";
import { requireUser } from "./auth.mjs";
import { countUsedAds, getActiveSubscription } from "./billing.mjs";
import { UUID_RE, findDraft } from "./briefs.mjs";
import { sql, withLock } from "./db.mjs";
import { FalError, IMAGE_TO_VIDEO, TEXT_TO_VIDEO, getStatus, getVideoUrl, submitVideo } from "./fal.mjs";
import { json } from "./http.mjs";
import { uploadStore, videoStore } from "./stores.mjs";

const IN_PROGRESS = ["queued", "generating", "saving"];
const GIVE_UP_AFTER_MS = 30 * 60 * 1000;
const STALE_SAVE_MS = 3 * 60 * 1000;
const WATCH_FOR_MS = 12 * 60 * 1000;
const WATCH_INTERVAL_MS = 8000;

const STYLE_CUES = {
  "Premium and elegant": "luxurious and refined, soft golden lighting, slow graceful camera moves, rich deep tones",
  "Bold and energetic": "dynamic fast camera moves, punchy high-contrast lighting, vivid saturated colors, kinetic energy",
  "Warm and friendly": "warm natural sunlight, an inviting cozy atmosphere, gentle handheld camera, authentic and human",
  "Playful and colorful": "a bright cheerful color palette, bouncy playful motion, fun whimsical details",
  "Minimal and modern": "a clean minimal set, neutral palette, crisp studio lighting, precise smooth camera moves",
};

const NEGATIVE_PROMPT =
  "blur, distortion, low quality, warped or gibberish text, watermark, subtitles, deformed hands, flicker, amateur footage";

function buildPrompt(brief, hasStartFrame) {
  const cues = STYLE_CUES[brief.style] ?? STYLE_CUES["Premium and elegant"];
  const opening = hasStartFrame
    ? `Bring this image to life as a cinematic ${AD_DURATION_SECONDS}-second commercial for ${brief.business_name}.`
    : `A cinematic ${AD_DURATION_SECONDS}-second commercial for ${brief.business_name}.`;
  return [
    opening,
    brief.description,
    `Made to appeal to ${brief.audience}.`,
    `Visual style: ${brief.style.toLowerCase()}, ${cues}.`,
    "Shot like a high-end TV advertisement with the product as the hero: an eye-catching opening hook, a striking product moment and a confident closing shot. Professional color grading, shallow depth of field, premium film look.",
  ]
    .join(" ")
    .slice(0, 2500);
}

function toPublic(row) {
  const status = IN_PROGRESS.includes(row.status) ? "generating" : row.status;
  return {
    id: row.id,
    title: row.title,
    status,
    aspectRatio: row.aspect_ratio,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    error: status === "failed" ? row.error : null,
    videoUrl: status === "ready" ? `/api/ads/${row.id}/video` : null,
    downloadUrl: status === "ready" ? `/api/ads/${row.id}/video?download=1` : null,
  };
}

function customerMessage(error) {
  if (error instanceof FalError) {
    if (error.status === 422) return `The video service couldn't use this brief: ${error.message}`;
    if (error.status === 401 || error.status === 403 || error.status === 429) {
      return "Video generation is temporarily unavailable. This ad hasn't been counted against your plan.";
    }
  }
  return "We couldn't start your video. This ad hasn't been counted against your plan. Please try again.";
}

async function startFrameDataUri(briefId, context) {
  const files = await sql`
    SELECT blob_key, content_type FROM ad_brief_files WHERE brief_id = ${briefId} ORDER BY created_at
  `;
  const file = files.find((f) => START_FRAME_TYPES.includes(f.content_type));
  if (!file) return null;
  const data = await uploadStore(context).get(file.blob_key, { type: "arrayBuffer" });
  if (!data) return null;
  return `data:${file.content_type};base64,${Buffer.from(data).toString("base64")}`;
}

async function getOwnedAd(id, userId) {
  if (!UUID_RE.test(id)) return null;
  const [row] = await sql`SELECT * FROM ad_videos WHERE id = ${id} AND user_id = ${userId}`;
  return row ?? null;
}

async function markFailed(id, message) {
  const [row] = await sql`
    UPDATE ad_videos SET status = 'failed', error = ${message}, updated_at = NOW(), completed_at = NOW()
    WHERE id = ${id} RETURNING *
  `;
  return row;
}

// Downloads the finished video from fal.ai and keeps it in Netlify Blobs.
async function saveVideo(row, context) {
  try {
    const videoUrl = await getVideoUrl(row.fal_response_url);
    const res = await fetch(videoUrl);
    if (!res.ok) throw new Error(`Video download failed (${res.status}).`);
    const data = await res.arrayBuffer();
    const blobKey = `ads/${row.user_id}/${row.id}.mp4`;
    await videoStore(context).set(blobKey, data, { metadata: { contentType: "video/mp4" } });
    const [saved] = await sql`
      UPDATE ad_videos
      SET status = 'ready', video_blob_key = ${blobKey}, video_size_bytes = ${data.byteLength},
          updated_at = NOW(), completed_at = NOW()
      WHERE id = ${row.id} RETURNING *
    `;
    return saved;
  } catch (error) {
    console.error(`Saving video ${row.id} failed:`, error.message);
    if (error instanceof FalError && !error.retryable) {
      return markFailed(row.id, "The video couldn't be generated. This ad hasn't been counted against your plan.");
    }
    // Try again on the next status check.
    const [reverted] = await sql`
      UPDATE ad_videos SET status = 'generating', updated_at = NOW() WHERE id = ${row.id} AND status = 'saving' RETURNING *
    `;
    return reverted ?? row;
  }
}

// Moves a video one step forward: checks fal.ai and saves the result when done.
async function advance(row, context, { inline = false } = {}) {
  if (!IN_PROGRESS.includes(row.status)) return row;
  if (!row.fal_status_url) {
    // The job never reached fal.ai (for example the server restarted mid-request).
    if (Date.now() - new Date(row.created_at).getTime() < 2 * 60 * 1000) return row;
    return markFailed(row.id, "We couldn't start your video. This ad hasn't been counted against your plan.");
  }

  if (Date.now() - new Date(row.created_at).getTime() > GIVE_UP_AFTER_MS) {
    return markFailed(row.id, "The video took too long to generate. This ad hasn't been counted against your plan.");
  }

  if (row.status === "saving") {
    if (Date.now() - new Date(row.updated_at).getTime() < STALE_SAVE_MS) return row;
    await sql`UPDATE ad_videos SET status = 'generating' WHERE id = ${row.id} AND status = 'saving'`;
  }

  let falStatus;
  try {
    falStatus = await getStatus(row.fal_status_url);
  } catch (error) {
    console.error(`Status check for video ${row.id} failed:`, error.message);
    return row;
  }
  if (falStatus !== "COMPLETED") return row;

  // Claim the save so concurrent checks don't download the same video twice.
  const [claimed] = await sql`
    UPDATE ad_videos SET status = 'saving', updated_at = NOW()
    WHERE id = ${row.id} AND status IN ('queued', 'generating') RETURNING *
  `;
  if (!claimed) return row;

  if (inline) return saveVideo(claimed, context);
  context.waitUntil?.(saveVideo(claimed, context));
  return claimed;
}

// Keeps checking a new video in the background, so it's saved even if the
// customer closes the page. Page visits pick up anything this misses.
async function watch(id, context) {
  const deadline = Date.now() + WATCH_FOR_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, WATCH_INTERVAL_MS));
    const [row] = await sql`SELECT * FROM ad_videos WHERE id = ${id}`;
    if (!row || !IN_PROGRESS.includes(row.status)) return;
    await advance(row, context, { inline: true });
  }
}

export async function generateAd(req, context, briefId) {
  const { user, response } = await requireUser();
  if (response) return response;

  const brief = await findDraft(briefId, user.id);
  if (!brief) return json({ error: "This brief was not found or has already been used." }, 404);

  const sub = await getActiveSubscription(user.id);
  if (!sub) return json({ error: "Choose a plan to start creating ads.", code: "no_plan" }, 402);

  const startFrame = await startFrameDataUri(brief.id, context);
  const model = startFrame ? IMAGE_TO_VIDEO : TEXT_TO_VIDEO;
  const prompt = buildPrompt(brief, Boolean(startFrame));

  // Reserve one ad from the allowance. The lock stops two tabs from both
  // taking the last ad of the month.
  const videoId = await withLock(`ads:${user.id}`, async (client) => {
    const used = await countUsedAds(client, user.id, sub.current_period_start);
    if (used >= sub.planDetails.adsPerMonth) return null;
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO ad_videos (id, user_id, brief_id, title, prompt, model, aspect_ratio, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'queued')`,
      [id, user.id, brief.id, brief.business_name, prompt, model, brief.aspect_ratio],
    );
    await client.query("UPDATE ad_briefs SET status = 'submitted', submitted_at = NOW() WHERE id = $1", [brief.id]);
    return id;
  });

  if (!videoId) {
    return json(
      { error: `You've used all ${sub.planDetails.adsPerMonth} ads in your ${sub.planDetails.name} plan this month.`, code: "limit_reached" },
      402,
    );
  }

  const input = {
    prompt,
    negative_prompt: NEGATIVE_PROMPT,
    duration: String(AD_DURATION_SECONDS),
    cfg_scale: 0.5,
    ...(startFrame ? { image_url: startFrame } : { aspect_ratio: brief.aspect_ratio }),
  };

  let job;
  try {
    job = await submitVideo(model, input);
  } catch (error) {
    console.error(`fal.ai submit for video ${videoId} failed:`, error.message);
    const message = customerMessage(error);
    await markFailed(videoId, message);
    // Let the customer try the same brief again.
    await sql`UPDATE ad_briefs SET status = 'draft', submitted_at = NULL WHERE id = ${brief.id}`;
    return json({ error: message }, 502);
  }

  const [row] = await sql`
    UPDATE ad_videos
    SET status = 'generating', fal_request_id = ${job.requestId}, fal_status_url = ${job.statusUrl},
        fal_response_url = ${job.responseUrl}, updated_at = NOW()
    WHERE id = ${videoId} RETURNING *
  `;
  context.waitUntil?.(watch(videoId, context));

  return json({ ad: toPublic(row) }, 201);
}

export async function listAds() {
  const { user, response } = await requireUser();
  if (response) return response;

  const rows = await sql`SELECT * FROM ad_videos WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 50`;
  return json({ ads: rows.map(toPublic) });
}

export async function getAd(req, context, id) {
  const { user, response } = await requireUser();
  if (response) return response;

  const row = await getOwnedAd(id, user.id);
  if (!row) return json({ error: "Ad not found." }, 404);
  return json({ ad: toPublic(await advance(row, context)) });
}

function downloadName(title) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "adspark-ad"}.mp4`;
}

export async function streamVideo(req, context, id) {
  const { user, response } = await requireUser();
  if (response) return response;

  const row = await getOwnedAd(id, user.id);
  if (!row || row.status !== "ready" || !row.video_blob_key) {
    return json({ error: "This video isn't ready yet." }, 404);
  }

  const download = new URL(req.url).searchParams.get("download") === "1";
  const headers = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${downloadName(row.title)}"`,
  };
  const store = videoStore(context);

  // Browsers (Safari in particular) ask for byte ranges to play video.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && !download) {
    const data = await store.get(row.video_blob_key, { type: "arrayBuffer" });
    if (!data) return json({ error: "Video file is missing." }, 404);
    const size = data.byteLength;
    let start = range[1] === "" ? size - Number(range[2]) : Number(range[1]);
    let end = range[1] === "" || range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);
    start = Math.max(0, start);
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    return new Response(data.slice(start, end + 1), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }

  const stream = await store.get(row.video_blob_key, { type: "stream" });
  if (!stream) return json({ error: "Video file is missing." }, 404);
  if (row.video_size_bytes) headers["Content-Length"] = String(row.video_size_bytes);
  return new Response(stream, { headers });
}
