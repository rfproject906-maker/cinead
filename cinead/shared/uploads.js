// Upload rules shared by the create-ad form and the server.
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file

export const ACCEPTED_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".heic",
  ".pdf", ".txt", ".doc", ".docx", ".ppt", ".pptx", ".key",
  ".mp4", ".mov", ".mp3", ".wav", ".zip",
];

export function isAcceptedFile(name) {
  const lower = String(name).toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
