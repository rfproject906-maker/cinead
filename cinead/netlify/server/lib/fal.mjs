// Thin client for the fal.ai queue API.
// Kling 2.5 Turbo Pro: 1080p, 10-second clips, $0.07 per second (≈ $0.70 per ad).
export const TEXT_TO_VIDEO = "fal-ai/kling-video/v2.5-turbo/pro/text-to-video";
export const IMAGE_TO_VIDEO = "fal-ai/kling-video/v2.5-turbo/pro/image-to-video";

const QUEUE_URL = "https://queue.fal.run";

export class FalError extends Error {
  constructor(message, { status, retryable = false } = {}) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

function authHeaders() {
  const key = process.env.FAL_KEY?.trim();
  if (!key) throw new FalError("Video generation is not configured.");
  return { Authorization: `Key ${key}` };
}

async function readError(res) {
  const data = await res.json().catch(() => null);
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg ?? String(d)).join("; ");
  return `fal.ai request failed (${res.status}).`;
}

// Only fal.ai URLs we were given are ever called with the API key.
function assertFalUrl(url) {
  const { protocol, hostname } = new URL(url);
  if (protocol !== "https:" || !(hostname === "fal.run" || hostname.endsWith(".fal.run") || hostname.endsWith(".fal.ai"))) {
    throw new FalError("Unexpected fal.ai URL.");
  }
}

export async function submitVideo(model, input) {
  const res = await fetch(`${QUEUE_URL}/${model}`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new FalError(await readError(res), { status: res.status });
  }
  const data = await res.json();
  if (!data.request_id || !data.status_url || !data.response_url) {
    throw new FalError("fal.ai returned an unexpected response.");
  }
  return { requestId: data.request_id, statusUrl: data.status_url, responseUrl: data.response_url };
}

// Returns "IN_QUEUE", "IN_PROGRESS" or "COMPLETED".
export async function getStatus(statusUrl) {
  assertFalUrl(statusUrl);
  const res = await fetch(statusUrl, { headers: authHeaders() });
  if (!res.ok) {
    throw new FalError(await readError(res), { status: res.status, retryable: res.status >= 500 || res.status === 429 });
  }
  const data = await res.json();
  return data.status;
}

// Returns the finished video's URL, or throws if the job failed.
export async function getVideoUrl(responseUrl) {
  assertFalUrl(responseUrl);
  const res = await fetch(responseUrl, { headers: authHeaders() });
  if (!res.ok) {
    throw new FalError(await readError(res), { status: res.status, retryable: res.status >= 500 || res.status === 429 });
  }
  const data = await res.json();
  const url = data?.video?.url;
  if (!url) throw new FalError("fal.ai finished without returning a video.");
  return url;
}
