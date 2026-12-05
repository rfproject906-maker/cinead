-- Customer support conversations. A customer opens a ticket with a first
-- message, then the customer and dev accounts (shown as "Support") reply in
-- the same thread until a dev closes it.
CREATE TABLE support_tickets (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_by TEXT NOT NULL DEFAULT 'customer' CHECK (last_message_by IN ('customer', 'support')),
  closed_at TIMESTAMPTZ,
  closed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX support_tickets_user_id_idx ON support_tickets (user_id, last_message_at DESC);
CREATE INDEX support_tickets_status_idx ON support_tickets (status, last_message_at DESC);

CREATE TABLE support_messages (
  id UUID PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('customer', 'support')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX support_messages_ticket_id_idx ON support_messages (ticket_id, created_at);
