const STRIPE_API = "https://api.stripe.com/v1";

export class StripeError extends Error {}

export async function stripe(path, { method = "GET", params } = {}) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) throw new StripeError("Payments are not configured yet.");

  const url = method === "GET" && params ? `${STRIPE_API}${path}?${new URLSearchParams(params)}` : `${STRIPE_API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      ...(method === "GET" ? {} : { "Content-Type": "application/x-www-form-urlencoded" }),
    },
    body: method === "GET" || !params ? undefined : new URLSearchParams(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`Stripe ${method} ${path} failed:`, data?.error?.message ?? res.status);
    throw new StripeError(data?.error?.message ?? `Stripe request failed (${res.status}).`);
  }
  return data;
}
