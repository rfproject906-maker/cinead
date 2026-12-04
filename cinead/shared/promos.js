// Promo code format, shared by the website and the server.
export const PROMO_CODE_RE = /^[A-Z0-9_-]{3,32}$/;

export function normalizePromoCode(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

export function discountedCents(priceCents, percentOff) {
  return Math.round((priceCents * (100 - percentOff)) / 100);
}

export function durationLabel(duration) {
  return duration === "forever" ? "every month" : "for the first month";
}
