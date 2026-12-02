import { createCheckoutSession } from "./lib/checkout.mjs";
import { createBrief, submitBrief, uploadBriefFile } from "./lib/briefs.mjs";
import { json } from "./lib/http.mjs";

const routes = [
  { method: "POST", pattern: /^\/api\/checkout$/, handle: (req) => createCheckoutSession(req) },
  { method: "POST", pattern: /^\/api\/briefs$/, handle: (req) => createBrief(req) },
  { method: "POST", pattern: /^\/api\/briefs\/([^/]+)\/files$/, handle: (req, ctx, [id]) => uploadBriefFile(req, ctx, id) },
  { method: "POST", pattern: /^\/api\/briefs\/([^/]+)\/submit$/, handle: (req, ctx, [id]) => submitBrief(id) },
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
