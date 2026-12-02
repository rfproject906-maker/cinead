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
