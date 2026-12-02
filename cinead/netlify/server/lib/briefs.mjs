import { getDatabase } from "@netlify/database";
import { getDeployStore, getStore } from "@netlify/blobs";
import { MAX_FILE_BYTES, MAX_FILES, isAcceptedFile } from "../../../shared/uploads.js";
import { json } from "./http.mjs";

// Created on first use so a database problem never stops checkout from working.
let connection;
const db = {
  get sql() {
    connection ??= getDatabase();
    return (...args) => connection.sql(...args);
  },
};

const STYLES = [
  "Premium and elegant",
  "Bold and energetic",
  "Warm and friendly",
  "Playful and colorful",
  "Minimal and modern",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Production uploads go to the site-wide store; previews and branch deploys
// keep their uploads in a deploy-scoped store so test files never mix in.
function uploadStore(context) {
  if (context?.deploy?.context === "production") {
    return getStore("ad-brief-uploads");
  }
  return getDeployStore("ad-brief-uploads");
}

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export async function createBrief(req) {
  const body = await req.json().catch(() => null);
  if (!body) return json({ error: "Invalid request." }, 400);

  const brief = {
    businessName: cleanText(body.name, 120),
    email: cleanText(body.email, 254),
    description: cleanText(body.description, 2000),
    audience: cleanText(body.audience, 300),
    style: STYLES.includes(body.style) ? body.style : STYLES[0],
  };

  if (!brief.businessName || !brief.description || !brief.audience) {
    return json({ error: "Please fill in every field." }, 400);
  }
  if (!EMAIL_RE.test(brief.email)) {
    return json({ error: "Please enter a valid email address." }, 400);
  }

  const id = crypto.randomUUID();
  await db.sql`
    INSERT INTO ad_briefs (id, business_name, email, description, audience, style)
    VALUES (${id}, ${brief.businessName}, ${brief.email}, ${brief.description}, ${brief.audience}, ${brief.style})
  `;

  return json({ id }, 201);
}

async function findDraft(briefId) {
  if (!UUID_RE.test(briefId)) return null;
  const [brief] = await db.sql`SELECT id, status FROM ad_briefs WHERE id = ${briefId}`;
  return brief && brief.status === "draft" ? brief : null;
}

export async function uploadBriefFile(req, context, briefId) {
  const brief = await findDraft(briefId);
  if (!brief) return json({ error: "This brief can no longer take uploads." }, 404);

  const [{ count }] = await db.sql`SELECT COUNT(*)::int AS count FROM ad_brief_files WHERE brief_id = ${briefId}`;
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
  await db.sql`
    INSERT INTO ad_brief_files (id, brief_id, blob_key, file_name, content_type, size_bytes)
    VALUES (${fileId}, ${briefId}, ${blobKey}, ${fileName}, ${contentType}, ${file.size})
  `;

  return json({ id: fileId, name: fileName, size: file.size }, 201);
}

export async function submitBrief(briefId) {
  const brief = await findDraft(briefId);
  if (!brief) return json({ error: "Brief not found." }, 404);

  await db.sql`UPDATE ad_briefs SET status = 'submitted', submitted_at = NOW() WHERE id = ${briefId}`;
  const files = await db.sql`
    SELECT file_name, size_bytes FROM ad_brief_files WHERE brief_id = ${briefId} ORDER BY created_at
  `;

  return json({ id: briefId, status: "submitted", files: files.map((f) => ({ name: f.file_name, size: f.size_bytes })) });
}
