import { isDev, requireDev, requireUser } from "./auth.mjs";
import { UUID_RE } from "./briefs.mjs";
import { sql } from "./db.mjs";
import { json } from "./http.mjs";

const MAX_SUBJECT = 150;
const MAX_MESSAGE = 4000;
const MAX_OPEN_TICKETS = 10;
const STATUS_FILTERS = ["open", "closed", "all"];

// Every reply from a dev account is shown under this name, never the dev's own name.
export const SUPPORT_NAME = "Support";

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, maxLength);
}

function describeTicket(row, { forDev = false } = {}) {
  return {
    id: row.id,
    subject: row.subject,
    status: row.status,
    lastMessageAt: row.last_message_at,
    lastMessageBy: row.last_message_by,
    createdAt: row.created_at,
    closedAt: row.closed_at,
    ...(row.message_count !== undefined ? { messageCount: row.message_count } : {}),
    ...(row.preview !== undefined ? { preview: row.preview } : {}),
    ...(forDev ? { customer: { email: row.user_email, name: row.user_name } } : {}),
  };
}

// Dev accounts only ever appear as "Support". The author's id is never sent.
function describeMessage(row, ticket, { forDev = false } = {}) {
  const fromSupport = row.author_role === "support";
  return {
    id: row.id,
    from: row.author_role,
    authorName: fromSupport ? SUPPORT_NAME : forDev ? ticket.user_name || ticket.user_email : "You",
    body: row.body,
    createdAt: row.created_at,
  };
}

// Loads a ticket the current user may see: their own, or any ticket for a dev.
async function loadTicket(id) {
  const { user, response } = await requireUser();
  if (response) return { response };
  if (!UUID_RE.test(id)) return { response: json({ error: "Ticket not found." }, 404) };

  const [ticket] = await sql`SELECT * FROM support_tickets WHERE id = ${id}`;
  const dev = isDev(user);
  if (!ticket || (ticket.user_id !== user.id && !dev)) {
    return { response: json({ error: "Ticket not found." }, 404) };
  }
  // A dev looking at someone else's ticket is acting as support.
  const asSupport = dev && ticket.user_id !== user.id;
  return { user, ticket, asSupport };
}

async function ticketWithMessages(ticket, asSupport) {
  const messages = await sql`
    SELECT * FROM support_messages WHERE ticket_id = ${ticket.id} ORDER BY created_at ASC, id ASC
  `;
  return {
    ticket: describeTicket(ticket, { forDev: asSupport }),
    messages: messages.map((row) => describeMessage(row, ticket, { forDev: asSupport })),
  };
}

// Tickets the logged-in customer has opened.
export async function listMyTickets() {
  const { user, response } = await requireUser();
  if (response) return response;

  const rows = await sql`
    SELECT * FROM support_tickets WHERE user_id = ${user.id}
    ORDER BY (status = 'open') DESC, last_message_at DESC
    LIMIT 100
  `;
  return json({ tickets: rows.map((row) => describeTicket(row)) });
}

export async function createTicket(req) {
  const { user, response } = await requireUser();
  if (response) return response;

  const body = await req.json().catch(() => null);
  const subject = cleanText(body?.subject, MAX_SUBJECT);
  const message = cleanText(body?.message, MAX_MESSAGE);
  if (!subject) return json({ error: "Add a short subject so we know what it's about." }, 400);
  if (!message) return json({ error: "Write your question or message." }, 400);

  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM support_tickets WHERE user_id = ${user.id} AND status = 'open'
  `;
  if (count >= MAX_OPEN_TICKETS) {
    return json({ error: `You already have ${count} open tickets. Reply in one of those and we'll get back to you.` }, 429);
  }

  const id = crypto.randomUUID();
  const name = cleanText(user.name, 120) || null;
  const [ticket] = await sql`
    INSERT INTO support_tickets (id, user_id, user_email, user_name, subject)
    VALUES (${id}, ${user.id}, ${user.email}, ${name}, ${subject})
    RETURNING *
  `;
  await sql`
    INSERT INTO support_messages (id, ticket_id, author_id, author_role, body)
    VALUES (${crypto.randomUUID()}, ${id}, ${user.id}, 'customer', ${message})
  `;
  return json(await ticketWithMessages(ticket, false), 201);
}

export async function getTicket(id) {
  const { ticket, asSupport, response } = await loadTicket(id);
  if (response) return response;
  return json(await ticketWithMessages(ticket, asSupport));
}

export async function replyToTicket(req, id) {
  const { user, ticket, asSupport, response } = await loadTicket(id);
  if (response) return response;

  if (ticket.status === "closed") {
    return json(
      { error: asSupport ? "This ticket is closed. Reopen it to reply." : "This ticket is closed. Open a new one if you need more help." },
      409,
    );
  }

  const body = await req.json().catch(() => null);
  const message = cleanText(body?.message, MAX_MESSAGE);
  if (!message) return json({ error: "Write a message first." }, 400);

  const role = asSupport ? "support" : "customer";
  await sql`
    INSERT INTO support_messages (id, ticket_id, author_id, author_role, body)
    VALUES (${crypto.randomUUID()}, ${ticket.id}, ${user.id}, ${role}, ${message})
  `;
  const [updated] = await sql`
    UPDATE support_tickets SET last_message_at = NOW(), last_message_by = ${role}
    WHERE id = ${ticket.id}
    RETURNING *
  `;
  return json(await ticketWithMessages(updated, asSupport), 201);
}

// Dev only: close or reopen a ticket.
export async function updateTicket(req, id) {
  const { user, response } = await requireDev();
  if (response) return response;
  if (!UUID_RE.test(id)) return json({ error: "Ticket not found." }, 404);

  const body = await req.json().catch(() => null);
  if (body?.status !== "open" && body?.status !== "closed") return json({ error: "Nothing to update." }, 400);

  const closing = body.status === "closed";
  const [ticket] = await sql`
    UPDATE support_tickets SET
      status = ${body.status},
      closed_at = ${closing ? new Date() : null},
      closed_by = ${closing ? user.id : null}
    WHERE id = ${id}
    RETURNING *
  `;
  if (!ticket) return json({ error: "Ticket not found." }, 404);
  return json(await ticketWithMessages(ticket, ticket.user_id !== user.id));
}

// Dev only: every ticket, newest activity first.
export async function listAllTickets(req) {
  const { response } = await requireDev();
  if (response) return response;

  const requested = new URL(req.url).searchParams.get("status");
  const status = STATUS_FILTERS.includes(requested) ? requested : "open";

  const rows = await sql`
    SELECT t.*,
      (SELECT COUNT(*)::int FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
      (SELECT LEFT(m.body, 160) FROM support_messages m WHERE m.ticket_id = t.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS preview
    FROM support_tickets t
    WHERE ${status}::text = 'all' OR t.status = ${status}::text
    ORDER BY (t.status = 'open') DESC, (t.last_message_by = 'customer') DESC, t.last_message_at DESC
    LIMIT 300
  `;
  const [counts] = await sql`
    SELECT
      COUNT(*) FILTER (WHERE status = 'open')::int AS open,
      COUNT(*) FILTER (WHERE status = 'open' AND last_message_by = 'customer')::int AS awaiting,
      COUNT(*) FILTER (WHERE status = 'closed')::int AS closed
    FROM support_tickets
  `;
  return json({ tickets: rows.map((row) => describeTicket(row, { forDev: true })), counts });
}
