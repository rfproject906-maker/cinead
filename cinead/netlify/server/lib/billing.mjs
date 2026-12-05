import { plans } from "../../../shared/plans.js";
import { isDev, requireUser } from "./auth.mjs";
import { sql } from "./db.mjs";
import { json } from "./http.mjs";
import { stripe, StripeError } from "./stripe.mjs";
import { findUsablePromo } from "./promos.mjs";

// Stripe Managed Payments requires a product tax code on every line item.
// txcd_10103001 = Software as a service (SaaS), business use.
const TAX_CODE = "txcd_10103001";
const ACTIVE_STATUSES = ["active", "trialing"];
const RESYNC_AFTER_MS = 10 * 60 * 1000;
const SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9]+$/;

// Remembers "no subscription found in Stripe" briefly so free accounts don't
// trigger a Stripe search on every page load.
const recentlyNotFound = new Map();

function toDate(seconds) {
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

function periodOf(sub) {
  const item = sub.items?.data?.[0];
  return {
    start: toDate(sub.current_period_start ?? item?.current_period_start),
    end: toDate(sub.current_period_end ?? item?.current_period_end),
  };
}

async function saveSubscription(userId, sub) {
  const plan = plans.find((p) => p.id === sub.metadata?.plan);
  if (!plan) return null;
  const { start, end } = periodOf(sub);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
  const cancelling = Boolean(sub.cancel_at_period_end) || sub.cancel_at != null;
  const promoCode = sub.metadata?.promo_code || null;

  const [row] = await sql`
    INSERT INTO subscriptions (stripe_subscription_id, user_id, stripe_customer_id, plan, status, current_period_start, current_period_end, cancel_at_period_end, promo_code, synced_at)
    VALUES (${sub.id}, ${userId}, ${customer}, ${plan.id}, ${sub.status}, ${start}, ${end}, ${cancelling}, ${promoCode}, NOW())
    ON CONFLICT (stripe_subscription_id) DO UPDATE SET
      status = EXCLUDED.status,
      plan = EXCLUDED.plan,
      current_period_start = EXCLUDED.current_period_start,
      current_period_end = EXCLUDED.current_period_end,
      cancel_at_period_end = EXCLUDED.cancel_at_period_end,
      promo_code = COALESCE(subscriptions.promo_code, EXCLUDED.promo_code),
      synced_at = NOW()
    WHERE subscriptions.user_id = EXCLUDED.user_id
    RETURNING *
  `;
  return row ?? null;
}

async function refreshIfStale(row) {
  const stale =
    Date.now() - new Date(row.synced_at).getTime() > RESYNC_AFTER_MS ||
    (row.current_period_end && new Date(row.current_period_end).getTime() < Date.now());
  if (!stale) return row;
  try {
    const sub = await stripe(`/subscriptions/${row.stripe_subscription_id}`);
    return (await saveSubscription(row.user_id, sub)) ?? row;
  } catch (error) {
    console.error("Could not refresh subscription:", error.message);
    return row;
  }
}

// Finds subscriptions paid for in Stripe that were never confirmed on the
// site, for example when the customer closed the tab right after paying.
async function findInStripe(userId) {
  const last = recentlyNotFound.get(userId);
  if (last && Date.now() - last < 2 * 60 * 1000) return [];
  try {
    const result = await stripe("/subscriptions/search", {
      params: { query: `metadata['user_id']:'${userId.replace(/[^A-Za-z0-9-]/g, "")}'`, limit: "5" },
    });
    const saved = [];
    for (const sub of result.data ?? []) {
      const row = await saveSubscription(userId, sub);
      if (row) saved.push(row);
    }
    if (saved.length === 0) recentlyNotFound.set(userId, Date.now());
    return saved;
  } catch (error) {
    console.error("Could not search Stripe subscriptions:", error.message);
    return [];
  }
}

// Adds whole months in UTC. When the target month is shorter, the date lands on its last day
// (31 January + 1 month = 28 or 29 February), the same way Stripe renews monthly plans.
export function addMonths(date, months) {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  target.setUTCHours(date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
  return target;
}

// The monthly period that contains `now`, counted from `anchor`. Each period is computed from
// the anchor itself, so a plan started on the 31st goes back to the 31st after a short month.
export function monthlyPeriod(anchor, now = new Date()) {
  let months = Math.max(0, (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth());
  while (months > 0 && addMonths(anchor, months) > now) months -= 1;
  while (addMonths(anchor, months + 1) <= now) months += 1;
  return { start: addMonths(anchor, months), end: addMonths(anchor, months + 1) };
}

// When this dev account's free plan started. The first time a dev account is seen, its plan
// starts now, or at its first ad if it already made some, so no earlier ad escapes the count.
async function devPlanStart(userId) {
  const rows = await sql`
    WITH inserted AS (
      INSERT INTO dev_plans (user_id, started_at)
      SELECT ${userId} AS user_id, LEAST(NOW(), COALESCE(MIN(created_at), NOW())) AS started_at
      FROM ad_videos WHERE user_id = ${userId}
      ON CONFLICT (user_id) DO NOTHING
      RETURNING started_at
    )
    SELECT started_at FROM inserted
    UNION ALL
    SELECT started_at FROM dev_plans WHERE user_id = ${userId}
    LIMIT 1
  `;
  return new Date(rows[0].started_at);
}

// Dev accounts get the top plan for free. Like a paid plan, its allowance renews
// every month on the day the plan started.
async function complimentarySubscription(userId) {
  const best = plans.reduce((top, plan) => (plan.priceCents > top.priceCents ? plan : top));
  const { start, end } = monthlyPeriod(await devPlanStart(userId));
  return {
    stripe_subscription_id: null,
    plan: best.id,
    status: "active",
    current_period_start: start,
    current_period_end: end,
    cancel_at_period_end: false,
    complimentary: true,
    planDetails: best,
  };
}

async function getPaidSubscription(userId) {
  let rows = await sql`SELECT * FROM subscriptions WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 5`;
  if (rows.length === 0) rows = await findInStripe(userId);

  for (const row of rows) {
    const current = await refreshIfStale(row);
    if (ACTIVE_STATUSES.includes(current.status)) {
      const plan = plans.find((p) => p.id === current.plan);
      if (plan) return { ...current, planDetails: plan };
    }
  }
  return null;
}

// The plan the account can use right now: a paid Stripe subscription first,
// otherwise the free dev plan for dev accounts.
export async function getActiveSubscription(user) {
  const paid = await getPaidSubscription(user.id);
  if (paid) return paid;
  return isDev(user) ? complimentarySubscription(user.id) : null;
}

// Ads that count against this billing period. Failed videos don't count.
export async function countUsedAds(runner, userId, periodStart) {
  const since = periodStart ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  if (runner) {
    const { rows } = await runner.query(
      "SELECT COUNT(*)::int AS count FROM ad_videos WHERE user_id = $1 AND created_at >= $2 AND status <> 'failed'",
      [userId, since],
    );
    return rows[0].count;
  }
  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM ad_videos
    WHERE user_id = ${userId} AND created_at >= ${since} AND status <> 'failed'
  `;
  return count;
}

function describeSubscription(sub, used) {
  if (!sub) return { subscription: null, usage: null };
  const limit = sub.planDetails.adsPerMonth;
  return {
    subscription: {
      plan: sub.planDetails.id,
      planName: sub.planDetails.name,
      status: sub.status,
      renewsAt: sub.cancel_at_period_end ? null : sub.current_period_end,
      endsAt: sub.cancel_at_period_end ? sub.current_period_end : null,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
      complimentary: Boolean(sub.complimentary),
    },
    usage: { used, limit, remaining: Math.max(0, limit - used) },
  };
}

export async function getAccount() {
  const { user, response } = await requireUser();
  if (response) return response;

  const sub = await getActiveSubscription(user);
  const used = sub ? await countUsedAds(null, user.id, sub.current_period_start) : 0;
  return json({
    user: { id: user.id, email: user.email, name: user.name ?? null, isDev: isDev(user) },
    ...describeSubscription(sub, used),
  });
}

export async function createCheckoutSession(req) {
  const { user, response } = await requireUser();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const plan = plans.find((p) => p.id === body?.plan);
  if (!plan) return json({ error: "Unknown plan." }, 400);

  // Dev accounts can still buy a plan on top of their free one, to test checkout and promo codes.
  const existing = await getPaidSubscription(user.id);
  if (existing) {
    return json({ error: `You already have the ${existing.planDetails.name} plan.` }, 409);
  }

  let promo = null;
  if (typeof body?.promoCode === "string" && body.promoCode.trim()) {
    const found = await findUsablePromo(body.promoCode);
    if (found.error) return json({ error: found.error, code: "invalid_promo" }, 400);
    promo = found.promo;
  }

  const origin = new URL(req.url).origin;
  try {
    const session = await stripe("/checkout/sessions", {
      method: "POST",
      params: {
        mode: "subscription",
        client_reference_id: user.id,
        customer_email: user.email,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "eur",
        "line_items[0][price_data][unit_amount]": String(plan.priceCents),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": `AdSpark ${plan.name}`,
        "line_items[0][price_data][product_data][description]": `${plan.adsPerMonth} cinematic 10-second ads per month, exported in 1080p.`,
        "line_items[0][price_data][product_data][tax_code]": TAX_CODE,
        "metadata[plan]": plan.id,
        "metadata[user_id]": user.id,
        "subscription_data[metadata][plan]": plan.id,
        "subscription_data[metadata][user_id]": user.id,
        "subscription_data[metadata][ads_per_month]": String(plan.adsPerMonth),
        ...(promo
          ? {
              "discounts[0][coupon]": promo.stripe_coupon_id,
              "metadata[promo_code]": promo.code,
              "subscription_data[metadata][promo_code]": promo.code,
              // A 100% discount doesn't need a card.
              ...(promo.percent_off === 100 ? { payment_method_collection: "if_required" } : {}),
            }
          : {}),
        success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}#create`,
        cancel_url: `${origin}/?checkout=cancelled#pricing`,
      },
    });
    if (!session.url) throw new StripeError("Checkout session has no URL.");
    return json({ url: session.url });
  } catch (error) {
    if (error instanceof StripeError) {
      const message = promo
        ? "Could not start checkout with this promo code. It may have expired or been fully used."
        : "Could not start checkout. Please try again.";
      return json({ error: message }, 502);
    }
    throw error;
  }
}

// Called when the customer returns from Stripe, so the plan is active right away.
export async function confirmCheckout(req) {
  const { user, response } = await requireUser();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  if (!SESSION_ID_RE.test(sessionId)) return json({ error: "Invalid checkout session." }, 400);

  let session;
  try {
    session = await stripe(`/checkout/sessions/${sessionId}`, { params: { "expand[]": "subscription" } });
  } catch (error) {
    if (error instanceof StripeError) return json({ error: "Could not confirm your payment yet." }, 502);
    throw error;
  }

  if (session.client_reference_id !== user.id) {
    return json({ error: "This checkout belongs to a different account." }, 403);
  }
  if (session.status !== "complete" || !session.subscription || typeof session.subscription === "string") {
    return json({ error: "Your payment hasn't completed yet." }, 409);
  }

  recentlyNotFound.delete(user.id);
  await saveSubscription(user.id, session.subscription);
  return getAccount();
}

// Cancels at the end of the current billing period (cancel: true), or undoes that (cancel: false).
// The customer keeps their plan and remaining ads until the period ends.
async function setCancellation(cancel) {
  const { user, response } = await requireUser();
  if (response) return response;

  const sub = await getPaidSubscription(user.id);
  if (!sub) {
    const message = isDev(user)
      ? "Your free dev plan can't be cancelled. Only paid plans can."
      : "You don't have an active plan to cancel.";
    return json({ error: message }, 404);
  }

  try {
    const updated = await stripe(`/subscriptions/${sub.stripe_subscription_id}`, {
      method: "POST",
      params: { cancel_at_period_end: cancel ? "true" : "false" },
    });
    await saveSubscription(user.id, updated);
  } catch (error) {
    if (error instanceof StripeError) {
      return json({ error: cancel ? "Could not cancel your plan. Please try again." : "Could not resume your plan. Please try again." }, 502);
    }
    throw error;
  }
  return getAccount();
}

export function cancelSubscription() {
  return setCancellation(true);
}

export function resumeSubscription() {
  return setCancellation(false);
}
