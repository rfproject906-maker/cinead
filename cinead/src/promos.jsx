import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { plans, formatEuro } from "../shared/plans.js";
import { discountedCents, durationLabel, normalizePromoCode, PROMO_CODE_RE } from "../shared/promos.js";
import { api, useAccount } from "./account.jsx";

function formatDate(value, month = "long") {
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month, year: "numeric" });
}

// Promo code box on the pricing section. Calls onApply with the checked code, or null to remove it.
export function PromoCodeField({ promo, onApply, disabled }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  async function apply(event) {
    event.preventDefault();
    const code = normalizePromoCode(value);
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/promo-codes/check", { method: "POST", body: { code } });
      onApply(data.promo);
      setValue("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (promo) {
    return (
      <div className="promo-box promo-applied" role="status">
        <span className="promo-tag">{promo.code}</span>
        <span>
          <strong>{promo.percentOff}% off</strong> {durationLabel(promo.duration)}, applied to every plan below.
        </span>
        <button type="button" className="promo-remove" onClick={() => onApply(null)} disabled={disabled}>
          Remove
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="promo-box promo-closed">
        <button type="button" className="promo-toggle" onClick={() => setOpen(true)}>
          Have a promo code?
        </button>
      </div>
    );
  }

  return (
    <form className="promo-box promo-form" onSubmit={apply}>
      <label htmlFor="promo-input">Promo code</label>
      <div className="promo-row">
        <input
          id="promo-input"
          value={value}
          onChange={(event) => setValue(event.target.value.toUpperCase())}
          placeholder="ENTER CODE"
          autoComplete="off"
          spellCheck="false"
          maxLength={32}
          autoFocus
        />
        <button className="button button-ghost button-small" type="submit" disabled={busy || !value.trim() || disabled}>
          {busy ? "Checking…" : "Apply"}
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}

export function PlanPrice({ plan, promo }) {
  if (!promo) {
    return (
      <p className="price">
        {formatEuro(plan.priceCents)}<span> / month</span>
      </p>
    );
  }
  const cents = promo.prices?.[plan.id] ?? discountedCents(plan.priceCents, promo.percentOff);
  return (
    <div className="price-discounted">
      <p className="price">
        {formatEuro(cents)}<span> / month</span>
      </p>
      <p className="price-was">
        <s>{formatEuro(plan.priceCents)}</s>
        <span>{promo.percentOff}% off {durationLabel(promo.duration)}</span>
      </p>
    </div>
  );
}

// Confirms cancelling the plan. Rendered in a portal so it isn't hidden with the mobile menu.
export function CancelPlanModal({ onClose }) {
  const { account, refreshAccount } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") closeRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sub = account?.subscription;
  const periodEnd = sub?.endsAt ?? sub?.renewsAt;

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await api("/api/subscription/cancel", { method: "POST" });
      await refreshAccount();
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cancel-title">
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        <span className="brand-mark modal-mark" aria-hidden="true">A</span>
        {done ? (
          <>
            <h2 id="cancel-title">Your plan is cancelled</h2>
            <p className="modal-intro">
              You won't be charged again.
              {periodEnd ? ` You can keep creating ads until ${formatDate(periodEnd)}.` : ""} Changed your mind? You
              can resume your plan from the account menu before then.
            </p>
            <button type="button" className="button button-primary button-full" onClick={onClose}>Done</button>
          </>
        ) : (
          <>
            <h2 id="cancel-title">Cancel your {sub?.planName} plan?</h2>
            <p className="modal-intro">
              Your plan stops renewing and you won't be charged again.
              {periodEnd
                ? ` You keep your ${account?.usage?.remaining ?? 0} remaining ads until ${formatDate(periodEnd)}.`
                : ""}
            </p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="button button-ghost" onClick={onClose} disabled={busy}>Keep my plan</button>
              <button type="button" className="button button-danger" onClick={cancel} disabled={busy}>
                {busy ? "Cancelling…" : "Cancel plan"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

const EMPTY_PROMO = { code: "", percentOff: "20", duration: "once", maxRedemptions: "", expiresAt: "" };

function tomorrow() {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

// Dev-only section for creating and managing promo codes.
export function DevPromoCodes() {
  const { account } = useAccount();
  const isDev = Boolean(account?.user?.isDev);
  const [codes, setCodes] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_PROMO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [toggling, setToggling] = useState(null);

  useEffect(() => {
    if (!isDev) return;
    api("/api/promo-codes")
      .then((data) => setCodes(data.promoCodes))
      .catch((err) => setLoadError(err.message));
  }, [isDev]);

  if (!isDev) return null;

  function update(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === "code" ? value.toUpperCase() : value }));
  }

  async function create(event) {
    event.preventDefault();
    const code = normalizePromoCode(form.code);
    if (!PROMO_CODE_RE.test(code)) {
      setError("Use 3 to 32 letters, numbers, dashes or underscores for the code.");
      return;
    }
    setBusy(true);
    setError("");
    setCreated("");
    try {
      const data = await api("/api/promo-codes", {
        method: "POST",
        body: {
          code,
          percentOff: Number(form.percentOff),
          duration: form.duration,
          maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
          expiresAt: form.expiresAt || null,
        },
      });
      setCodes((current) => [data.promoCode, ...(current ?? [])]);
      setCreated(data.promoCode.code);
      setForm(EMPTY_PROMO);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(promo) {
    setToggling(promo.code);
    try {
      const data = await api(`/api/promo-codes/${encodeURIComponent(promo.code)}`, {
        method: "PATCH",
        body: { active: !promo.active },
      });
      setCodes((current) => current.map((item) => (item.code === promo.code ? data.promoCode : item)));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setToggling(null);
    }
  }

  const percent = Number(form.percentOff);
  const validPercent = Number.isInteger(percent) && percent >= 1 && percent <= 100;

  return (
    <section className="section section-tint" id="promo-codes">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Dev tools · only visible to dev accounts</p>
          <h2>Promo codes</h2>
          <p>
            Create codes that take a percentage off any plan. Customers enter them on the pricing section before
            checkout.
          </p>
        </div>

        <div className="dev-grid">
          <form className="dev-card create-form" onSubmit={create}>
            <h3>New promo code</h3>
            <label className="field-label">
              Code
              <input name="code" value={form.code} onChange={update} placeholder="LAUNCH20" maxLength={32} required autoComplete="off" spellCheck="false" />
            </label>
            <div className="field-row">
              <label className="field-label">
                Discount (%)
                <input name="percentOff" type="number" min="1" max="100" step="1" value={form.percentOff} onChange={update} required />
              </label>
              <label className="field-label">
                Applies
                <select name="duration" value={form.duration} onChange={update}>
                  <option value="once">First month only</option>
                  <option value="forever">Every month</option>
                </select>
              </label>
            </div>
            <div className="field-row">
              <label className="field-label">
                Usage limit <small>optional</small>
                <input name="maxRedemptions" type="number" min="1" step="1" value={form.maxRedemptions} onChange={update} placeholder="Unlimited" />
              </label>
              <label className="field-label">
                Expires <small>optional</small>
                <input name="expiresAt" type="date" min={tomorrow()} value={form.expiresAt} onChange={update} />
              </label>
            </div>
            {validPercent && (
              <p className="dev-preview">
                {plans.map((plan) => (
                  <span key={plan.id}>
                    {plan.name}: <s>{formatEuro(plan.priceCents)}</s> → <strong>{formatEuro(discountedCents(plan.priceCents, percent))}</strong>
                  </span>
                ))}
              </p>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            {created && <p className="form-notice" role="status">{created} is live. Share it with customers.</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create promo code"}
            </button>
          </form>

          <div className="dev-card">
            <h3>Your codes</h3>
            {loadError && <p className="form-error" role="alert">{loadError}</p>}
            {codes === null && !loadError && <p className="muted-note">Loading…</p>}
            {codes?.length === 0 && <p className="muted-note">No promo codes yet. Create the first one.</p>}
            {codes?.length > 0 && (
              <ul className="promo-list">
                {codes.map((promo) => {
                  const expired = promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now();
                  const usedUp = promo.maxRedemptions && promo.redemptions >= promo.maxRedemptions;
                  const state = !promo.active ? "Off" : expired ? "Expired" : usedUp ? "Used up" : "Live";
                  return (
                    <li key={promo.code} className={state === "Live" ? "" : "promo-inactive"}>
                      <div>
                        <span className="promo-tag">{promo.code}</span>
                        <span className={`promo-state promo-state-${state.toLowerCase().replace(" ", "-")}`}>{state}</span>
                      </div>
                      <small>
                        {promo.percentOff}% off {durationLabel(promo.duration)} · used {promo.redemptions}
                        {promo.maxRedemptions ? ` of ${promo.maxRedemptions}` : ""} times
                        {promo.expiresAt ? ` · until ${formatDate(promo.expiresAt, "short")}` : ""}
                      </small>
                      <button
                        type="button"
                        className="button button-ghost button-small"
                        onClick={() => toggle(promo)}
                        disabled={toggling === promo.code}
                      >
                        {promo.active ? "Turn off" : "Turn on"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
