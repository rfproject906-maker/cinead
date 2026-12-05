import { useCallback, useEffect, useRef, useState } from "react";
import { api, useAccount } from "./account.jsx";

const POLL_MS = 15000;
const MAX_SUBJECT = 150;
const MAX_MESSAGE = 4000;

function formatWhen(value) {
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short" }) +
        " · " +
        date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// Runs `callback` every POLL_MS while the tab is visible.
function usePolling(callback, enabled) {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") ref.current();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [enabled]);
}

function StatusPill({ ticket, asSupport }) {
  let label = "Open";
  let tone = "open";
  if (ticket.status === "closed") {
    label = "Closed";
    tone = "closed";
  } else if (asSupport && ticket.lastMessageBy === "customer") {
    label = "Needs reply";
    tone = "waiting";
  } else if (!asSupport && ticket.lastMessageBy === "support") {
    label = "New reply";
    tone = "replied";
  } else if (!asSupport) {
    label = "Waiting for us";
  } else {
    label = "Replied";
  }
  return <span className={`ticket-pill ticket-pill-${tone}`}>{label}</span>;
}

function TicketList({ tickets, selectedId, onSelect, asSupport, empty }) {
  if (tickets === null) return <p className="muted-note">Loading…</p>;
  if (tickets.length === 0) return <p className="muted-note">{empty}</p>;
  return (
    <ul className="ticket-list">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <button
            type="button"
            className={`ticket-item ${ticket.id === selectedId ? "ticket-item-active" : ""} ${ticket.status === "closed" ? "ticket-item-closed" : ""}`}
            onClick={() => onSelect(ticket.id)}
            aria-current={ticket.id === selectedId ? "true" : undefined}
          >
            <span className="ticket-item-top">
              <strong>{ticket.subject}</strong>
              <StatusPill ticket={ticket} asSupport={asSupport} />
            </span>
            {asSupport && (
              <span className="ticket-item-customer">{ticket.customer?.name ? `${ticket.customer.name} · ${ticket.customer.email}` : ticket.customer?.email}</span>
            )}
            {ticket.preview && <span className="ticket-item-preview">{ticket.preview}</span>}
            <small>
              {formatWhen(ticket.lastMessageAt)}
              {ticket.messageCount ? ` · ${ticket.messageCount} message${ticket.messageCount === 1 ? "" : "s"}` : ""}
            </small>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Thread({ messages, asSupport }) {
  const endRef = useRef(null);
  const count = messages.length;
  useEffect(() => {
    const list = endRef.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count]);

  return (
    <ol className="thread" aria-label="Messages">
      {messages.map((message) => {
        const mine = asSupport ? message.from === "support" : message.from === "customer";
        return (
          <li key={message.id} className={`bubble ${mine ? "bubble-mine" : ""} ${message.from === "support" ? "bubble-support" : ""}`}>
            <span className="bubble-author">
              {message.from === "support" && <span className="brand-mark bubble-mark" aria-hidden="true">A</span>}
              <strong>{message.authorName}</strong>
              <time dateTime={message.createdAt}>{formatWhen(message.createdAt)}</time>
            </span>
            <p>{message.body}</p>
          </li>
        );
      })}
      <li ref={endRef} className="thread-end" aria-hidden="true" />
    </ol>
  );
}

function ReplyBox({ onSend, placeholder, disabled }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const message = value.trim();
    if (!message) return;
    setBusy(true);
    setError("");
    try {
      await onSend(message);
      setValue("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="reply-box create-form" onSubmit={submit}>
      <label>
        <span className="sr-only">Your reply</span>
        <textarea
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit(event);
          }}
          placeholder={placeholder}
          rows="3"
          maxLength={MAX_MESSAGE}
          disabled={disabled || busy}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="reply-actions">
        <small className="field-hint">Ctrl + Enter to send</small>
        <button className="button button-primary button-small" type="submit" disabled={disabled || busy || !value.trim()}>
          {busy ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}

// Loads one ticket and keeps it fresh. Returns [data, setData, error].
function useTicket(id, onChange) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const dataRef = useRef(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const next = await api(`/api/support/tickets/${id}`);
      if (next.ticket.id !== id) return;
      const current = dataRef.current;
      const changed =
        current &&
        current.ticket.id === id &&
        (current.messages.length !== next.messages.length || current.ticket.status !== next.ticket.status);
      dataRef.current = next;
      setData(next);
      setError("");
      if (changed) changeRef.current?.(next.ticket);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    dataRef.current = null;
    setData(null);
    setError("");
    load();
  }, [load]);

  usePolling(load, Boolean(id));

  function update(next) {
    dataRef.current = next;
    setData(next);
    changeRef.current?.(next.ticket);
  }

  return [data, update, error];
}

function NewTicketForm({ onCreated, onCancel }) {
  const [form, setForm] = useState({ subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/support/tickets", { method: "POST", body: form });
      onCreated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="create-form support-new" onSubmit={submit}>
      <h3>Send us a message</h3>
      <p className="support-intro">Ask a question, report a problem or just say hi. We reply right here, and you'll see it in this tab.</p>
      <fieldset disabled={busy}>
        <label>
          Subject
          <input name="subject" value={form.subject} onChange={update} placeholder="e.g. Question about my plan" maxLength={MAX_SUBJECT} required />
        </label>
        <label>
          Message
          <textarea
            name="message"
            value={form.message}
            onChange={update}
            placeholder="How can we help?"
            rows="6"
            maxLength={MAX_MESSAGE}
            required
          />
        </label>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="reply-actions">
        {onCancel ? (
          <button type="button" className="button button-ghost button-small" onClick={onCancel} disabled={busy}>Cancel</button>
        ) : <span />}
        <button className="button button-primary" type="submit" disabled={busy || !form.subject.trim() || !form.message.trim()}>
          {busy ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}

function CustomerConversation({ id, onChange, onNew }) {
  const [data, setData, error] = useTicket(id, onChange);
  if (error && !data) return <div className="support-panel"><p className="form-error" role="alert">{error}</p></div>;
  if (!data) return <div className="support-panel"><p className="muted-note">Loading conversation…</p></div>;

  const { ticket, messages } = data;
  const closed = ticket.status === "closed";
  return (
    <div className="support-panel">
      <header className="support-panel-head">
        <div>
          <h3>{ticket.subject}</h3>
          <small>Opened {formatWhen(ticket.createdAt)}</small>
        </div>
        <StatusPill ticket={ticket} asSupport={false} />
      </header>
      <Thread messages={messages} asSupport={false} />
      {closed ? (
        <div className="thread-closed">
          <span>This conversation was closed by Support.</span>
          <button type="button" className="button button-ghost button-small" onClick={onNew}>Start a new one</button>
        </div>
      ) : (
        <ReplyBox
          placeholder="Write a message…"
          onSend={async (message) => setData(await api(`/api/support/tickets/${id}/messages`, { method: "POST", body: { message } }))}
        />
      )}
    </div>
  );
}

// Support tab for everyone: open a ticket, read replies from Support, reply back.
export function SupportCenter() {
  const { user, ready, openAuth } = useAccount();
  const [tickets, setTickets] = useState(null);
  const [selected, setSelected] = useState(null); // ticket id, "new", or null
  const [error, setError] = useState("");

  const loadTickets = useCallback(async () => {
    try {
      const data = await api("/api/support/tickets");
      setTickets(data.tickets);
      setError("");
      return data.tickets;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setTickets(null);
      setSelected(null);
      return;
    }
    loadTickets().then((list) => {
      if (!list) return;
      setSelected((current) => current ?? (list.length ? list[0].id : "new"));
    });
  }, [user, loadTickets]);

  usePolling(loadTickets, Boolean(user));

  function ticketChanged(ticket) {
    setTickets((current) => {
      if (!current) return [ticket];
      const rest = current.filter((item) => item.id !== ticket.id);
      return [ticket, ...rest];
    });
  }

  let body;
  if (!ready) {
    body = <div className="gate-card"><p className="muted-note">Loading…</p></div>;
  } else if (!user) {
    body = (
      <div className="gate-card">
        <span className="gate-icon" aria-hidden="true">✉</span>
        <h3>Log in to message us.</h3>
        <p>Create a free account or log in, then send us your question. Our replies show up right here.</p>
        <div className="gate-actions">
          <button type="button" className="button button-primary" onClick={() => openAuth("signup", { notice: "Create a free account to message our support team." })}>Sign up</button>
          <button type="button" className="button button-ghost" onClick={() => openAuth("login")}>Log in</button>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="support-grid">
        <aside className="dev-card support-sidebar">
          <div className="support-sidebar-head">
            <h3>Your conversations</h3>
            <button type="button" className="button button-ghost button-small" onClick={() => setSelected("new")}>New message</button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <TicketList
            tickets={tickets}
            selectedId={selected}
            onSelect={setSelected}
            asSupport={false}
            empty="No conversations yet."
          />
        </aside>
        {selected === "new" || !selected ? (
          <NewTicketForm
            onCancel={tickets?.length ? () => setSelected(tickets[0].id) : null}
            onCreated={(data) => {
              ticketChanged(data.ticket);
              setSelected(data.ticket.id);
            }}
          />
        ) : (
          <CustomerConversation id={selected} onChange={ticketChanged} onNew={() => setSelected("new")} />
        )}
      </div>
    );
  }

  return (
    <section className="section" id="support">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Customer support</p>
          <h2>Questions? Message us.</h2>
          <p>Send us a message about your ads, your plan or anything else. Our team replies here, usually within a day.</p>
        </div>
        {body}
      </div>
    </section>
  );
}

function DevConversation({ id, onChange }) {
  const [data, setData, error] = useTicket(id, onChange);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (error && !data) return <div className="support-panel"><p className="form-error" role="alert">{error}</p></div>;
  if (!data) return <div className="support-panel"><p className="muted-note">Loading conversation…</p></div>;

  const { ticket, messages } = data;
  const closed = ticket.status === "closed";

  async function setStatus(status) {
    setBusy(true);
    setActionError("");
    try {
      setData(await api(`/api/support/tickets/${id}`, { method: "PATCH", body: { status } }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="support-panel">
      <header className="support-panel-head">
        <div>
          <h3>{ticket.subject}</h3>
          <small>
            {ticket.customer?.name ? `${ticket.customer.name} · ` : ""}
            <a className="inline-link" href={`mailto:${ticket.customer?.email}`}>{ticket.customer?.email}</a>
            {" · opened "}{formatWhen(ticket.createdAt)}
          </small>
        </div>
        <div className="support-panel-actions">
          <StatusPill ticket={ticket} asSupport />
          <button
            type="button"
            className={`button button-small ${closed ? "button-ghost" : "button-danger"}`}
            onClick={() => setStatus(closed ? "open" : "closed")}
            disabled={busy}
          >
            {busy ? "Saving…" : closed ? "Reopen ticket" : "Close ticket"}
          </button>
        </div>
      </header>
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      <Thread messages={messages} asSupport />
      {closed ? (
        <div className="thread-closed">
          <span>This ticket is closed{ticket.closedAt ? ` (${formatWhen(ticket.closedAt)})` : ""}. Reopen it to reply.</span>
        </div>
      ) : (
        <>
          <ReplyBox
            placeholder="Reply to the customer…"
            onSend={async (message) => setData(await api(`/api/support/tickets/${id}/messages`, { method: "POST", body: { message } }))}
          />
          <p className="support-note">Your reply is shown to the customer as “Support”.</p>
        </>
      )}
    </div>
  );
}

const FILTERS = [
  ["open", "Open"],
  ["closed", "Closed"],
  ["all", "All"],
];

// Dev-only tab: every ticket from every customer, with replies and closing.
export function DevSupportTickets() {
  const { account } = useAccount();
  const isDev = Boolean(account?.user?.isDev);
  const [filter, setFilter] = useState("open");
  const [tickets, setTickets] = useState(null);
  const [counts, setCounts] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api(`/api/support/all?status=${filter}`);
      setTickets(data.tickets);
      setCounts(data.counts);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [filter]);

  useEffect(() => {
    if (!isDev) return;
    setTickets(null);
    load();
  }, [isDev, load]);

  usePolling(load, isDev);

  if (!isDev) return null;

  return (
    <section className="section section-tint" id="support-tickets">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Dev tools · only visible to dev accounts</p>
          <h2>Support tickets</h2>
          <p>
            Every message customers send from the Support tab. Reply here (customers see your reply as “Support”) and
            close the ticket once it's sorted.
          </p>
        </div>

        <div className="support-grid">
          <aside className="dev-card support-sidebar">
            <div className="ticket-filters" role="tablist" aria-label="Filter tickets">
              {FILTERS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                  {counts && value !== "all" && <span className="filter-count">{counts[value]}</span>}
                </button>
              ))}
            </div>
            {counts?.awaiting > 0 && (
              <p className="support-awaiting">{counts.awaiting} waiting for a reply</p>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <TicketList
              tickets={tickets}
              selectedId={selected}
              onSelect={setSelected}
              asSupport
              empty={filter === "open" ? "No open tickets. All caught up." : "No tickets here."}
            />
          </aside>
          {selected ? (
            <DevConversation id={selected} onChange={() => load()} />
          ) : (
            <div className="support-panel support-panel-empty">
              <span className="gate-icon" aria-hidden="true">✉</span>
              <p className="muted-note">Pick a ticket to read the conversation and reply.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
