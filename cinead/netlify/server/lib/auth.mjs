import { getUser } from "@netlify/identity";
import { json } from "./http.mjs";

// Returns the logged-in Netlify Identity user, or a 401 response.
export async function requireUser() {
  const user = await getUser();
  if (!user?.id || !user.email) {
    return { response: json({ error: "Please log in to continue." }, 401) };
  }
  return { user };
}

function devEmails() {
  return (process.env.DEV_EMAILS ?? "")
    .split(/[\s,;]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

// Dev accounts can manage promo codes and get the top plan for free, for testing.
// An account is a dev account when its email is listed in DEV_EMAILS, or when it
// has the "dev" role in Netlify Identity.
export function isDev(user) {
  if (!user?.email) return false;
  if (Array.isArray(user.roles) && user.roles.includes("dev")) return true;
  return devEmails().includes(user.email.trim().toLowerCase());
}

// Returns the logged-in dev user, or an error response.
export async function requireDev() {
  const { user, response } = await requireUser();
  if (response) return { response };
  if (!isDev(user)) return { response: json({ error: "Only dev accounts can do this." }, 403) };
  return { user };
}
