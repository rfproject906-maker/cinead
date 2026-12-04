import { MAX_FILE_BYTES, MAX_FILES, isAcceptedFile } from "../../../shared/uploads.js";
import { ASPECT_RATIOS, STYLES } from "../../../shared/ads.js";
import { requireUser } from "./auth.mjs";
import { countUsedAds, getActiveSubscription } from "./billing.mjs";
import { sql } from "./db.mjs";
import { json } from "./http.mjs";
import { uploadStore } from "./stores.mjs";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

// Returns an error response when the account can't create another ad right now.
export async function allowanceProblem(user) {
  const userId = user.id;
  const sub = await getActiveSubscription(user);
  if (!sub) {
    return json({ error: "Choose a plan to start creating ads.", code: "no_plan" }, 402);
  }
  const used = await countUsedAds(null, userId, sub.current_period_start);
  if (used >= sub.planDetails.adsPerMonth) {
    return json(
      { error: `You've used all ${sub.planDetails.adsPerMonth} ads in your ${sub.planDetails.name} plan this month.`, code: "limit_reached" },
      402,
    );
  }
  return null;
}

export async function createBrief(req) {
  const { user, response } = await requireUser();
  if (response) return response;

  const problem = await allowanceProblem(user);
  if (problem) return problem;

  const body = await req.json().catch(() => null);
  if (!body) return json({ error: "Invalid request." }, 400);

  const brief = {
    businessName: cleanText(body.name, 120),
    email: user.email,
    description: cleanText(body.description, 2000),
    audience: cleanText(body.audience, 300),
    style: STYLES.includes(body.style) ? body.style : STYLES[0],
    aspectRatio: ASPECT_RATIOS.some((r) => r.id === body.aspectRatio) ? body.aspectRatio : ASPECT_RATIOS[0].id,
  };

  if (!brief.businessName || !brief.description || !brief.audience) {
    return json({ error: "Please fill in every field." }, 400);
  }

  const id = crypto.randomUUID();
  await sql`
    INSERT INTO ad_briefs (id, user_id, business_name, email, description, audience, style, aspect_ratio)
    VALUES (${id}, ${user.id}, ${brief.businessName}, ${brief.email}, ${brief.description}, ${brief.audience}, ${brief.style}, ${brief.aspectRatio})
  `;

  return json({ id }, 201);
}

export async function findDraft(briefId, userId) {
  if (!UUID_RE.test(briefId)) return null;
  const [brief] = await sql`SELECT * FROM ad_briefs WHERE id = ${briefId} AND user_id = ${userId}`;
  return brief && brief.status === "draft" ? brief : null;
}

export async function uploadBriefFile(req, context, briefId) {
  const { user, response } = await requireUser();
  if (response) return response;

  const brief = await findDraft(briefId, user.id);
  if (!brief) return json({ error: "This brief can no longer take uploads." }, 404);

  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM ad_brief_files WHERE brief_id = ${briefId}`;
  if (count >= MAX_FILES) {
    return json({ error: `You can attach up to ${MAX_FILES} files.` }, 400);
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return json({ error: "No file was received." }, 400);
  }
  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return json({ error: `${file.name} is larger than 5 MB.` }, 400);
  }
  if (!isAcceptedFile(file.name)) {
    return json({ error: `${file.name} is not a supported file type.` }, 400);
  }

  const fileId = crypto.randomUUID();
  const fileName = file.name.slice(0, 200);
  const contentType = file.type || "application/octet-stream";
  const blobKey = `briefs/${briefId}/${fileId}`;

  await uploadStore(context).set(blobKey, await file.arrayBuffer());
  await sql`
    INSERT INTO ad_brief_files (id, brief_id, blob_key, file_name, content_type, size_bytes)
    VALUES (${fileId}, ${briefId}, ${blobKey}, ${fileName}, ${contentType}, ${file.size})
  `;

  return json({ id: fileId, name: fileName, size: file.size }, 201);
}
