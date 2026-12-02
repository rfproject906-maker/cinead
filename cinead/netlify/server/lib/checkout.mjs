import { plans } from "../../../shared/plans.js";
import { json } from "./http.mjs";

const STRIPE_API = "https://api.stripe.com/v1";

export async function createCheckoutSession(req) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return json({ error: "Payments are not configured yet." }, 500);
  }

  const body = await req.json().catch(() => null);
  const plan = plans.find((p) => p.id === body?.plan);
  if (!plan) {
    return json({ error: "Unknown plan." }, 400);
  }

  const origin = new URL(req.url).origin;
  const params = new URLSearchParams({
    mode: "subscription",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(plan.priceCents),
    "line_items[0][price_data][recurring][interval]": "month",
    "line_items[0][price_data][product_data][name]": `AdSpark ${plan.name}`,
    "line_items[0][price_data][product_data][description]": `${plan.adsPerMonth} cinematic 10-second ads per month, exported in 1080p.`,
    "metadata[plan]": plan.id,
    "subscription_data[metadata][plan]": plan.id,
    "subscription_data[metadata][ads_per_month]": String(plan.adsPerMonth),
    billing_address_collection: "auto",
    success_url: `${origin}/?checkout=success&plan=${plan.id}#pricing`,
    cancel_url: `${origin}/?checkout=cancelled#pricing`,
  });

  const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    console.error("Stripe checkout session failed:", data?.error?.message ?? res.status);
    return json({ error: "Could not start checkout. Please try again." }, 502);
  }

  return json({ url: data.url });
}
