// Monthly subscription plans, shared by the website and the checkout server.
// The server only ever charges the prices defined here, never a price sent by the browser.
//
// Pricing rule: every ad must leave at least €1.30 profit after the ~€1.70
// production cost per ad and Stripe's fees (estimated conservatively at
// 3.95% + €0.25 per charge: card fee for non-EU cards plus Stripe Billing).
//   Starter €19 / 5 ads  → ≈ €1.90 profit per ad
//   Creator €39 / 12 ads → ≈ €1.40 profit per ad
//   Studio  €79 / 25 ads → ≈ €1.33 profit per ad
export const plans = [
  {
    id: "starter",
    name: "Starter",
    priceCents: 1900,
    adsPerMonth: 5,
    description: "A simple place to start.",
  },
  {
    id: "creator",
    name: "Creator",
    priceCents: 3900,
    adsPerMonth: 12,
    description: "For creating ads throughout the month.",
    recommended: true,
  },
  {
    id: "studio",
    name: "Studio",
    priceCents: 7900,
    adsPerMonth: 25,
    description: "More room for regular campaigns.",
  },
];

export function formatEuro(cents) {
  return `€${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

export function perAdLabel(plan) {
  return `€${(plan.priceCents / 100 / plan.adsPerMonth).toFixed(2)} per ad`;
}
