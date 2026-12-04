import { plans } from "../../../shared/plans.js";
import { discountedCents, normalizePromoCode, PROMO_CODE_RE } from "../../../shared/promos.js";
import { requireDev } from "./auth.mjs";
import { sql } from "./db.mjs";
import { json } from "./http.mjs";
import { stripe, StripeError } from "./stripe.mjs";

const DURATIONS = ["once", "forever"];

async function redemptionCounts() {
  const rows = await sql`
    SELECT promo_code, COUNT(*)::int AS count FROM subscriptions
    WHERE promo_code IS NOT NULL GROUP BY promo_code
  `;
  return new Map(rows.map((row) => [row.promo_code, row.count]));
}

async function redemptionsOf(code) {
  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM subscriptions WHERE promo_code = ${code}`;
  return count;
}

function describeForDev(row, redemptions) {
  return {
    code: row.code,
    percentOff: row.percent_off,
    duration: row.duration,
    maxRedemptions: row.max_redemptions,
    expiresAt: row.expires_at,
    active: row.active,
    redemptions,
    createdByEmail: row.created_by_email,
    createdAt: row.created_at,
  };
}

// What a shopper sees after entering a valid code.
function describeForShopper(row) {
  return {
    code: row.code,
    percentOff: row.percent_off,
    duration: row.duration,
    prices: Object.fromEntries(
      plans.map((plan) => [plan.id, discountedCents(plan.priceCents, row.percent_off)]),
    ),
  };
}

// Looks up a code that can be used at checkout right now.
export async function findUsablePromo(rawCode) {
  const code = normalizePromoCode(rawCode);
  if (!PROMO_CODE_RE.test(code)) return { error: "That promo code isn't valid." };

  const [row] = await sql`SELECT * FROM promo_codes WHERE code = ${code}`;
  if (!row || !row.active) return { error: "That promo code isn't valid." };
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
    return { error: "That promo code has expired." };
  }
  if (row.max_redemptions && (await redemptionsOf(code)) >= row.max_redemptions) {
    return { error: "That promo code has been fully used." };
  }
  return { promo: row };
}

export async function checkPromoCode(req) {
  const body = await req.json().catch(() => null);
  const { promo, error } = await findUsablePromo(body?.code);
  if (error) return json({ error }, 404);
  return json({ promo: describeForShopper(promo) });
}

export async function listPromoCodes() {
  const { response } = await requireDev();
  if (response) return response;

  const [rows, counts] = await Promise.all([
    sql`SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 200`,
    redemptionCounts(),
  ]);
  return json({ promoCodes: rows.map((row) => describeForDev(row, counts.get(row.code) ?? 0)) });
}

function parseExpiry(value) {
  if (value === undefined || value === null || value === "") return { expiresAt: null };
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { error: "Pick a valid expiry date." };
  // The code works until the end of the chosen day (UTC).
  const expiresAt = new Date(`${value}T23:59:59Z`);
  if (Number.isNaN(expiresAt.getTime())) return { error: "Pick a valid expiry date." };
  if (expiresAt.getTime() <= Date.now() + 60 * 1000) return { error: "The expiry date must be in the future." };
  return { expiresAt };
}

export async function createPromoCode(req) {
  const { user, response } = await requireDev();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const code = normalizePromoCode(body?.code);
  if (!PROMO_CODE_RE.test(code)) {
    return json({ error: "Use 3 to 32 letters, numbers, dashes or underscores for the code." }, 400);
  }

  const percentOff = Number(body?.percentOff);
  if (!Number.isInteger(percentOff) || percentOff < 1 || percentOff > 100) {
    return json({ error: "The discount must be a whole number from 1 to 100%." }, 400);
  }

  const duration = DURATIONS.includes(body?.duration) ? body.duration : null;
  if (!duration) return json({ error: "Choose whether the discount applies once or every month." }, 400);

  let maxRedemptions = null;
  if (body?.maxRedemptions !== undefined && body?.maxRedemptions !== null && body?.maxRedemptions !== "") {
    maxRedemptions = Number(body.maxRedemptions);
    if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 100000) {
      return json({ error: "The usage limit must be a whole number of at least 1." }, 400);
    }
  }

  const { expiresAt, error: expiryError } = parseExpiry(body?.expiresAt);
  if (expiryError) return json({ error: expiryError }, 400);

  const [existing] = await sql`SELECT code FROM promo_codes WHERE code = ${code}`;
  if (existing) return json({ error: `The code ${code} already exists.` }, 409);

  // Stripe applies the discount and also enforces the usage limit and expiry.
  let coupon;
  try {
    coupon = await stripe("/coupons", {
      method: "POST",
      params: {
        percent_off: String(percentOff),
        duration,
        name: `${code} (${percentOff}% off)`.slice(0, 40),
        "metadata[promo_code]": code,
        "metadata[created_by]": user.id,
        ...(maxRedemptions ? { max_redemptions: String(maxRedemptions) } : {}),
        ...(expiresAt ? { redeem_by: String(Math.floor(expiresAt.getTime() / 1000)) } : {}),
      },
    });
  } catch (error) {
    if (error instanceof StripeError) {
      return json({ error: "Could not create the discount in Stripe. Please try again." }, 502);
    }
    throw error;
  }

  const [row] = await sql`
    INSERT INTO promo_codes (code, percent_off, duration, max_redemptions, expires_at, stripe_coupon_id, created_by, created_by_email)
    VALUES (${code}, ${percentOff}, ${duration}, ${maxRedemptions}, ${expiresAt}, ${coupon.id}, ${user.id}, ${user.email})
    ON CONFLICT (code) DO NOTHING
    RETURNING *
  `;
  if (!row) {
    await stripe(`/coupons/${coupon.id}`, { method: "DELETE" }).catch(() => {});
    return json({ error: `The code ${code} already exists.` }, 409);
  }
  return json({ promoCode: describeForDev(row, 0) }, 201);
}

// Turns a code on or off. Turned-off codes can't be used for new purchases;
// subscriptions that already used them keep their discount.
export async function updatePromoCode(req, code) {
  const { response } = await requireDev();
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (typeof body?.active !== "boolean") return json({ error: "Nothing to update." }, 400);

  const normalized = normalizePromoCode(decodeURIComponent(code));
  const [row] = await sql`
    UPDATE promo_codes SET active = ${body.active} WHERE code = ${normalized} RETURNING *
  `;
  if (!row) return json({ error: "Promo code not found." }, 404);
  return json({ promoCode: describeForDev(row, await redemptionsOf(row.code)) });
}
