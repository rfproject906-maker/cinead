import {
  cancelSubscription,
  confirmCheckout,
  createCheckoutSession,
  getAccount,
  resumeSubscription,
} from "./lib/billing.mjs";
import { checkPromoCode, createPromoCode, listPromoCodes, updatePromoCode } from "./lib/promos.mjs";
import { createBrief, uploadBriefFile } from "./lib/briefs.mjs";
import { generateAd, getAd, listAds, streamVideo } from "./lib/ads.mjs";
import { createTicket, getTicket, listAllTickets, listMyTickets, replyToTicket, updateTicket } from "./lib/support.mjs";
import { json } from "./lib/http.mjs";

const routes = [
  { method: "GET", pattern: /^\/api\/account$/, handle: () => getAccount() },
  { method: "POST", pattern: /^\/api\/checkout$/, handle: (req) => createCheckoutSession(req) },
  { method: "POST", pattern: /^\/api\/checkout\/confirm$/, handle: (req) => confirmCheckout(req) },
  { method: "POST", pattern: /^\/api\/subscription\/cancel$/, handle: () => cancelSubscription() },
  { method: "POST", pattern: /^\/api\/subscription\/resume$/, handle: () => resumeSubscription() },
  { method: "POST", pattern: /^\/api\/promo-codes\/check$/, handle: (req) => checkPromoCode(req) },
  { method: "GET", pattern: /^\/api\/promo-codes$/, handle: () => listPromoCodes() },
  { method: "POST", pattern: /^\/api\/promo-codes$/, handle: (req) => createPromoCode(req) },
  { method: "PATCH", pattern: /^\/api\/promo-codes\/(?!check$)([^/]+)$/, handle: (req, ctx, [code]) => updatePromoCode(req, code) },
  { method: "POST", pattern: /^\/api\/briefs$/, handle: (req) => createBrief(req) },
  { method: "POST", pattern: /^\/api\/briefs\/([^/]+)\/files$/, handle: (req, ctx, [id]) => uploadBriefFile(req, ctx, id) },
  { method: "POST", pattern: /^\/api\/briefs\/([^/]+)\/generate$/, handle: (req, ctx, [id]) => generateAd(req, ctx, id) },
  { method: "GET", pattern: /^\/api\/ads$/, handle: () => listAds() },
  { method: "GET", pattern: /^\/api\/ads\/([^/]+)$/, handle: (req, ctx, [id]) => getAd(req, ctx, id) },
  { method: "GET", pattern: /^\/api\/ads\/([^/]+)\/video$/, handle: (req, ctx, [id]) => streamVideo(req, ctx, id) },
  { method: "GET", pattern: /^\/api\/support\/tickets$/, handle: () => listMyTickets() },
  { method: "POST", pattern: /^\/api\/support\/tickets$/, handle: (req) => createTicket(req) },
  { method: "GET", pattern: /^\/api\/support\/tickets\/([^/]+)$/, handle: (req, ctx, [id]) => getTicket(id) },
  { method: "PATCH", pattern: /^\/api\/support\/tickets\/([^/]+)$/, handle: (req, ctx, [id]) => updateTicket(req, id) },
  { method: "POST", pattern: /^\/api\/support\/tickets\/([^/]+)\/messages$/, handle: (req, ctx, [id]) => replyToTicket(req, id) },
  { method: "GET", pattern: /^\/api\/support\/all$/, handle: (req) => listAllTickets(req) },
];

export default async (req, context) => {
  const { pathname } = new URL(req.url);
  const matching = routes.filter((route) => route.pattern.test(pathname));

  if (matching.length === 0) {
    return json({ error: "Not found." }, 404);
  }

  const route = matching.find((r) => r.method === req.method);
  if (!route) {
    return json({ error: "Method not allowed." }, 405, { Allow: matching.map((r) => r.method).join(", ") });
  }

  try {
    return await route.handle(req, context, pathname.match(route.pattern).slice(1));
  } catch (error) {
    console.error(`${req.method} ${pathname} failed:`, error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};

export const config = { path: "/api/*" };
