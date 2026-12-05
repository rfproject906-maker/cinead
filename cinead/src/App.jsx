import { useEffect, useRef, useState } from "react";
import { plans, formatEuro, perAdLabel } from "../shared/plans.js";
import { MAX_FILES, MAX_FILE_BYTES, ACCEPTED_EXTENSIONS, isAcceptedFile, formatBytes } from "../shared/uploads.js";
import { ASPECT_RATIOS, START_FRAME_TYPES, STYLES } from "../shared/ads.js";
import { AccountProvider, api, useAccount } from "./account.jsx";
import { AdVideo, DownloadButton, MyAds, useLiveAd } from "./ads.jsx";
import { CancelPlanModal, DevPromoCodes, PlanPrice, PromoCodeField } from "./promos.jsx";
import { DevSupportTickets, SupportCenter } from "./support.jsx";

const questions = [
  {
    question: "How long are the ads?",
    answer: "Each ad is 10 seconds long and exported in 1080p, in landscape, vertical or square format.",
  },
  {
    question: "How fast do I get my ad?",
    answer:
      "Your video is generated right after you submit your brief, usually in 2 to 5 minutes. You can watch it on the site and download it as an MP4. Every ad stays in My ads, so you can download it again later.",
  },
  {
    question: "What can I upload?",
    answer: `Your logo, product photos, brand guidelines, scripts or anything else that helps: images (JPG, PNG, WebP, GIF, SVG, HEIC), PDFs, documents, presentations, short video or audio clips and ZIP files. Up to ${MAX_FILES} files per ad, 5 MB each. Your first photo (JPG, PNG or WebP) becomes the opening frame of the video.`,
  },
  {
    question: "How do the monthly plans work?",
    answer:
      "Create a free account, then pick a plan. Each plan is a monthly subscription with a set number of ads per month, and your allowance resets when the plan renews. If a video fails to generate, it doesn't count against your allowance. Payments are handled securely by Stripe.",
  },
  {
    question: "Can I cancel my plan?",
    answer:
      "Yes, anytime. Open your account menu and choose Cancel plan. You won't be charged again, and you keep your plan and remaining ads until the end of the billing period.",
  },
  {
    question: "How do I contact you?",
    answer:
      "Log in and open the Support tab to send us a message. Our team replies in the same conversation, usually within a day, and you can reply back anytime while it's open.",
  },
];

function AccountMenu({ onNavigate }) {
  const { user, account, ready, openAuth, signOut, refreshAccount } = useAccount();
  const [open, setOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState("");
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onClick(event) {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  if (!ready) return <span className="account-placeholder" aria-hidden="true" />;

  if (!user) {
    return (
      <div className="account-actions">
        <button type="button" className="nav-text-button" onClick={() => { onNavigate?.(); openAuth("login"); }}>
          Log in
        </button>
        <button type="button" className="button button-primary" onClick={() => { onNavigate?.(); openAuth("signup"); }}>
          Sign up
        </button>
      </div>
    );
  }

  async function resumePlan() {
    setPlanBusy(true);
    setPlanError("");
    try {
      await api("/api/subscription/resume", { method: "POST" });
      await refreshAccount();
    } catch (err) {
      setPlanError(err.message);
    } finally {
      setPlanBusy(false);
    }
  }

  const sub = account?.subscription;
  const shortDate = (value) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const label = user.name || user.email;
  return (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className="account-trigger"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar" aria-hidden="true">{label.slice(0, 1).toUpperCase()}</span>
        <span className="account-trigger-text">
          <strong>{label}</strong>
          <small>{account?.subscription ? `${account.subscription.planName} · ${account.usage.remaining} ads left` : "No plan yet"}</small>
        </span>
      </button>
      {open && (
        <div className="account-dropdown">
          <p>
            <strong>
              {user.email}
              {account?.user?.isDev && <span className="dev-badge">Dev</span>}
            </strong>
            {sub ? (
              <span>
                {sub.complimentary ? `${sub.planName} plan (free dev plan)` : `${sub.planName} plan`} · {account.usage.used} of{" "}
                {account.usage.limit} ads used
                {sub.renewsAt && ` · renews ${shortDate(sub.renewsAt)}`}
                {sub.endsAt && ` · ends ${shortDate(sub.endsAt)}`}
              </span>
            ) : (
              <span>You don't have a plan yet.</span>
            )}
          </p>
          <a href="#my-ads" onClick={() => { setOpen(false); onNavigate?.(); }}>My ads</a>
          {account?.user?.isDev && (
            <a href="#promo-codes" onClick={() => { setOpen(false); onNavigate?.(); }}>Promo codes</a>
          )}
          <a href="#support" onClick={() => { setOpen(false); onNavigate?.(); }}>Support</a>
          {account?.user?.isDev && (
            <a href="#support-tickets" onClick={() => { setOpen(false); onNavigate?.(); }}>Support tickets</a>
          )}
          {!sub && (
            <a href="#pricing" onClick={() => { setOpen(false); onNavigate?.(); }}>Choose a plan</a>
          )}
          {sub && !sub.complimentary && !sub.cancelAtPeriodEnd && (
            <button type="button" className="dropdown-danger" onClick={() => { setOpen(false); setConfirmCancel(true); }}>
              Cancel plan
            </button>
          )}
          {sub?.cancelAtPeriodEnd && (
            <button type="button" onClick={resumePlan} disabled={planBusy}>
              {planBusy ? "Resuming…" : "Resume plan"}
            </button>
          )}
          {planError && <span className="form-error dropdown-error" role="alert">{planError}</span>}
          <button type="button" onClick={() => { setOpen(false); onNavigate?.(); signOut(); }}>Log out</button>
        </div>
      )}
      {confirmCancel && <CancelPlanModal onClose={() => setConfirmCancel(false)} />}
    </div>
  );
}

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, account } = useAccount();

  const links = [
    ["#how-it-works", "How it works"],
    ["#pricing", "Pricing"],
    ["#create", "Create"],
    ...(user ? [["#my-ads", "My ads"]] : []),
    ...(account?.user?.isDev ? [["#promo-codes", "Promo codes"], ["#support-tickets", "Tickets"]] : []),
    ["#faq", "FAQ"],
    ["#support", "Support"],
  ];

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <nav className="nav wrap" aria-label="Main navigation">
        <a className="brand" href="#" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">A</span>
          AdSpark
        </a>

        <div className={`nav-links ${menuOpen ? "nav-links-open" : ""}`}>
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={closeMenu}>
              {label}
            </a>
          ))}
          <div className="mobile-cta">
            <AccountMenu onNavigate={closeMenu} />
          </div>
        </div>

        <div className="desktop-cta">
          <AccountMenu />
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-dot" />
            Cinematic video ads · 10 seconds each
          </span>

          <h1>
            Make your product
            <span className="gradient-text"> the main event.</span>
          </h1>

          <p className="hero-description">
            Give your ad a clear story and a cinematic look. Each video is
            10 seconds long and exported in 1080p.
          </p>

          <div className="hero-actions">
            <a className="button button-primary" href="#create">Create an ad</a>
            <a className="button button-ghost" href="#pricing">See pricing</a>
          </div>

          <p className="hero-note">
            Plans start at {formatEuro(plans[0].priceCents)}/month for {plans[0].adsPerMonth} ads.
          </p>

          <div className="spec-row">
            <div><span>Length</span><strong>10 seconds</strong></div>
            <div><span>Export</span><strong>1080p</strong></div>
            <div><span>Look</span><strong>Cinematic</strong></div>
          </div>
        </div>

        <div className="preview-card">
          <div
            className="preview-screen"
            role="img"
            aria-label="Illustration of a cinematic video frame"
          >
            <div className="screen-label">ADSPARK · 16:9</div>
            <div className="orb orb-one" />
            <div className="orb orb-two" />
            <div className="preview-product">
              <span>YOUR PRODUCT</span>
              <strong>Made to<br />stand out.</strong>
            </div>
            <div className="play-icon" aria-hidden="true">▶</div>
            <span className="duration">0:10 · 1080p</span>
          </div>
          <div className="storyboard">
            <div><span className="story-color color-one" /><strong>Hook</strong><small>0–3 sec</small></div>
            <div><span className="story-color color-two" /><strong>Product moment</strong><small>3–7 sec</small></div>
            <div><span className="story-color color-three" /><strong>Call to action</strong><small>7–10 sec</small></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const features = [
    {
      icon: "✦",
      title: "A look that fits your brand",
      text: "Choose a visual direction, from premium and elegant to playful and colorful.",
    },
    {
      icon: "◷",
      title: "Built around 10 seconds",
      text: "Every ad is shaped around a hook, a product moment, and a call to action.",
    },
    {
      icon: "▣",
      title: "Your assets, your story",
      text: "Upload your logo, product shots and brand files so the ad looks like you.",
    },
  ];

  return (
    <section className="section" id="features">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Made for your next campaign</p>
          <h2>A short ad with a clear point of view.</h2>
          <p>
            Start with your product and the story you want to tell. Add your
            images and files, choose a style, and AI turns it into a video.
          </p>
        </div>

        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <span className="feature-icon" aria-hidden="true">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    ["01", "Describe your business", "Tell us what your product is and who you want to reach."],
    ["02", "Add images and files", "Upload your logo, product photos and any brand material you want in the ad."],
    ["03", "Generate and download", "Pick a style and format. Your 10-second, 1080p video is ready in minutes to watch and download."],
  ];

  return (
    <section className="section section-tint" id="how-it-works">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">How it works</p>
          <h2>From a short brief to a finished ad.</h2>
          <p>No editing software needed. Three steps and your ad is ready.</p>
        </div>

        <div className="steps-grid">
          {steps.map(([number, title, text]) => (
            <article className="step-card" key={number}>
              <span className="step-number">{number}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>

        <a className="text-link" href="#create">Start your ad <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}

function Pricing() {
  const { user, account, ready, openAuth, refreshAccount } = useAccount();
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [error, setError] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState(null);
  const [promo, setPromo] = useState(null);
  const promoRef = useRef(null);
  promoRef.current = promo;
  const confirmedRef = useRef(false);

  // Read the result of a Stripe checkout once, when the visitor comes back.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("checkout");
    if (status === "success" || status === "cancelled") {
      setCheckoutStatus({ status, sessionId: params.get("session_id"), confirming: status === "success" });
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }

    // Re-enable the buttons if the visitor comes back from Stripe with the browser back button.
    function resetLoading(event) {
      if (event.persisted) setLoadingPlan(null);
    }
    window.addEventListener("pageshow", resetLoading);
    return () => window.removeEventListener("pageshow", resetLoading);
  }, []);

  // Activate the plan right away once the account has loaded.
  useEffect(() => {
    if (!ready || !checkoutStatus?.confirming || confirmedRef.current) return;
    confirmedRef.current = true;
    if (!user || !checkoutStatus.sessionId) {
      setCheckoutStatus((current) => ({ ...current, confirming: false }));
      return;
    }
    api("/api/checkout/confirm", { method: "POST", body: { sessionId: checkoutStatus.sessionId } })
      .then(() => refreshAccount())
      .catch(() => refreshAccount())
      .finally(() => setCheckoutStatus((current) => ({ ...current, confirming: false })));
  }, [ready, user, checkoutStatus, refreshAccount]);

  async function startCheckout(plan) {
    setError("");
    setLoadingPlan(plan.id);
    try {
      // Read the code from a ref so it's still applied when checkout continues after logging in.
      const promoCode = promoRef.current?.code;
      const data = await api("/api/checkout", { method: "POST", body: { plan: plan.id, ...(promoCode ? { promoCode } : {}) } });
      window.location.href = data.url;
    } catch (err) {
      if (err.code === "invalid_promo") setPromo(null);
      setError(err.message || "Could not start checkout. Please try again.");
      setLoadingPlan(null);
    }
  }

  function subscribe(plan) {
    if (!user) {
      openAuth("signup", {
        notice: `Create a free account to continue to checkout for the ${plan.name} plan.`,
        afterLogin: () => startCheckout(plan),
      });
      return;
    }
    startCheckout(plan);
  }

  const currentPlan = account?.subscription?.plan;
  const activePlan = plans.find((p) => p.id === currentPlan);
  // Dev accounts on the free plan can still buy a plan, to test checkout and promo codes.
  const onFreeDevPlan = Boolean(account?.subscription?.complimentary);
  const hasPaidPlan = Boolean(currentPlan) && !onFreeDevPlan;

  return (
    <section className="section" id="pricing">
      <div className="wrap">
        <div className="section-heading centered">
          <p className="kicker">Simple monthly plans</p>
          <h2>Pick the plan that fits your pace.</h2>
          <p>
            Every ad is 10 seconds long and exported in 1080p. Each plan has a
            clear number of ads per month.
          </p>
        </div>

        {checkoutStatus && (
          <div
            className={`checkout-banner ${checkoutStatus.status === "success" ? "checkout-banner-success" : ""}`}
            role="status"
          >
            {checkoutStatus.status === "success" ? (
              checkoutStatus.confirming ? (
                <>
                  <strong>Confirming your payment…</strong>
                  <span>This only takes a moment.</span>
                </>
              ) : (
                <>
                  <strong>Thank you, your subscription is active.</strong>
                  <span>
                    {activePlan
                      ? `You're on the ${activePlan.name} plan with ${activePlan.adsPerMonth} ads per month. `
                      : ""}
                    <a className="inline-link" href="#create">Create your first ad →</a>
                  </span>
                </>
              )
            ) : (
              <>
                <strong>Checkout was cancelled.</strong>
                <span>You have not been charged. Pick a plan whenever you're ready.</span>
              </>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => setCheckoutStatus(null)}>×</button>
          </div>
        )}

        {!hasPaidPlan && (
          <PromoCodeField
            promo={promo}
            disabled={loadingPlan !== null}
            onApply={(next) => {
              setPromo(next);
              setError("");
            }}
          />
        )}

        <div className="pricing-grid">
          {plans.map((plan) => {
            const isCurrent = plan.id === currentPlan && !onFreeDevPlan;
            const isDevPlan = plan.id === currentPlan && onFreeDevPlan;
            return (
              <article
                className={`price-card ${plan.recommended ? "price-card-featured" : ""} ${isCurrent ? "price-card-current" : ""}`}
                key={plan.id}
              >
                {isCurrent || isDevPlan ? (
                  <span className="recommend-badge badge-current">{isDevPlan ? "Your free dev plan" : "Your plan"}</span>
                ) : (
                  plan.recommended && <span className="recommend-badge">Recommended</span>
                )}
                <h3>{plan.name}</h3>
                <p className="plan-description">{plan.description}</p>
                <PlanPrice plan={plan} promo={hasPaidPlan ? null : promo} />
                <div className="plan-allowance">
                  <strong>{plan.adsPerMonth} ads per month</strong>
                  <span>{perAdLabel(plan)}</span>
                </div>
                <ul className="plan-list">
                  <li>10-second AI video ads</li>
                  <li>1080p MP4 download</li>
                  <li>Landscape, vertical or square</li>
                </ul>
                {isCurrent ? (
                  <a className="button button-primary button-full" href="#create">Create an ad</a>
                ) : (
                  <button
                    type="button"
                    className={`button ${plan.recommended ? "button-primary" : "button-ghost"} button-full`}
                    onClick={() => subscribe(plan)}
                    disabled={loadingPlan !== null || hasPaidPlan}
                  >
                    {loadingPlan === plan.id ? "Opening checkout…" : `Subscribe to ${plan.name}`}
                  </button>
                )}
              </article>
            );
          })}
        </div>

        {error && (
          <p className="checkout-error" role="alert">{error}</p>
        )}

        <p className="pricing-note">
          {account?.subscription?.cancelAtPeriodEnd
            ? `Your plan is cancelled and ends on ${new Date(account.subscription.endsAt).toLocaleDateString(undefined, { day: "numeric", month: "long" })}. You can resume it from the account menu.`
            : hasPaidPlan
              ? "You can have one plan at a time. Plans renew monthly until cancelled. Cancel anytime from the account menu."
              : "Plans renew monthly until cancelled, and you can cancel anytime. Payments are processed securely by Stripe."}
        </p>
      </div>
    </section>
  );
}


const EMPTY_FORM = {
  name: "",
  description: "",
  audience: "",
  style: STYLES[0],
  aspectRatio: ASPECT_RATIOS[0].id,
};

let nextFileKey = 1;

function FileDropzone({ files, onAdd, onRemove, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (!disabled) onAdd(event.dataTransfer.files);
  }

  return (
    <div className="upload-field">
      <span className="field-label">
        Images and files <small>Optional · up to {MAX_FILES} files, 5 MB each</small>
      </span>
      <div
        className={`dropzone ${dragging ? "dropzone-active" : ""} ${disabled ? "dropzone-disabled" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <span className="dropzone-icon" aria-hidden="true">⇪</span>
        <strong>Drag and drop your logo, product photos or brand files</strong>
        <span>Your first JPG, PNG or WebP photo becomes the opening shot of the video</span>
        <button
          type="button"
          className="button button-ghost button-small"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          Choose files
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept={`image/*,${ACCEPTED_EXTENSIONS.join(",")}`}
          onChange={(event) => {
            onAdd(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map((item) => (
            <li key={item.key} className={`file-item file-${item.status}`}>
              {item.previewUrl ? (
                <img src={item.previewUrl} alt="" className="file-thumb" />
              ) : (
                <span className="file-thumb file-thumb-icon" aria-hidden="true">
                  {item.file.name.split(".").pop().slice(0, 4).toUpperCase()}
                </span>
              )}
              <span className="file-meta">
                <strong>{item.file.name}</strong>
                <small>
                  {formatBytes(item.file.size)}
                  {item.isStartFrame && " · Opening shot"}
                  {item.status === "uploading" && " · Uploading…"}
                  {item.status === "done" && " · Uploaded"}
                  {item.status === "error" && " · Upload failed"}
                </small>
              </span>
              <button
                type="button"
                className="file-remove"
                aria-label={`Remove ${item.file.name}`}
                onClick={() => onRemove(item.key)}
                disabled={disabled}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CreateGate() {
  const { user, account, ready, openAuth } = useAccount();
  if (!ready) return <div className="gate-card"><p className="muted-note">Loading your account…</p></div>;

  if (!user) {
    return (
      <div className="gate-card">
        <span className="gate-icon" aria-hidden="true">✦</span>
        <h3>Create a free account to make your ad.</h3>
        <p>Your ads are saved to your account so you can watch and download them any time.</p>
        <div className="gate-actions">
          <button type="button" className="button button-primary" onClick={() => openAuth("signup")}>Sign up</button>
          <button type="button" className="button button-ghost" onClick={() => openAuth("login")}>Log in</button>
        </div>
      </div>
    );
  }

  if (!account?.subscription) {
    return (
      <div className="gate-card">
        <span className="gate-icon" aria-hidden="true">◆</span>
        <h3>Choose a plan to start creating.</h3>
        <p>
          Plans start at {formatEuro(plans[0].priceCents)}/month for {plans[0].adsPerMonth} ads.
          Your video is generated in minutes and ready to download.
        </p>
        <div className="gate-actions">
          <a className="button button-primary" href="#pricing">See plans</a>
        </div>
      </div>
    );
  }

  const renews = account.subscription.renewsAt
    ? new Date(account.subscription.renewsAt).toLocaleDateString(undefined, { day: "numeric", month: "long" })
    : null;
  return (
    <div className="gate-card">
      <span className="gate-icon" aria-hidden="true">◷</span>
      <h3>You've used all {account.usage.limit} ads this month.</h3>
      <p>
        {account.subscription.cancelAtPeriodEnd
          ? "Your plan is cancelled, so it won't renew. Resume it from the account menu to keep creating ads next month."
          : `Your ${account.subscription.planName} allowance resets ${renews ? `on ${renews}` : "when your plan renews"}.`}
        Your finished ads are still in My ads.
      </p>
      <div className="gate-actions">
        <a className="button button-ghost" href="#my-ads">Go to My ads</a>
      </div>
    </div>
  );
}

function GenerationResult({ ad: initialAd, onDone, onStartOver }) {
  const ad = useLiveAd(initialAd, onDone);
  return (
    <div className="result-card" role="status" aria-live="polite">
      <div className="result-copy">
        <p className="kicker">
          {ad.status === "ready" ? "Your ad is ready" : ad.status === "failed" ? "Something went wrong" : "In production"}
        </p>
        <h3>{ad.title}</h3>
        <p>
          {ad.status === "ready" && "Watch it below and download the MP4. It's also saved in My ads."}
          {ad.status === "generating" &&
            "Your 10-second video is being generated. You can stay here or leave this page: it keeps going and shows up in My ads when it's done."}
          {ad.status === "failed" && "This ad wasn't counted against your plan, so you can try again."}
        </p>
        <div className="gate-actions">
          <DownloadButton ad={ad} />
          {ad.status !== "generating" && (
            <button type="button" className="button button-ghost" onClick={onStartOver}>Create another ad</button>
          )}
        </div>
      </div>
      <AdVideo ad={ad} large />
    </div>
  );
}

function CreateAd({ onAdCreated }) {
  const { account, refreshAccount } = useAccount();
  const [form, setForm] = useState(EMPTY_FORM);
  const [files, setFiles] = useState([]);
  const [fileNotice, setFileNotice] = useState("");
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const filesRef = useRef(files);
  const briefRef = useRef(null); // { id, uploaded: Set of file keys }
  filesRef.current = files;
  const submitting = Boolean(step);

  // Free image previews when the component goes away.
  useEffect(() => () => filesRef.current.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl)), []);

  const canCreate = account?.subscription && account.usage.remaining > 0;

  function updateForm(event) {
    briefRef.current = null;
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    const rejected = [];
    const accepted = [];
    const slots = MAX_FILES - files.length;

    for (const file of incoming) {
      if (!isAcceptedFile(file.name)) {
        rejected.push(`${file.name} is not a supported file type`);
      } else if (file.size > MAX_FILE_BYTES) {
        rejected.push(`${file.name} is larger than 5 MB`);
      } else if (accepted.length >= slots) {
        rejected.push(`${file.name} was not added (limit of ${MAX_FILES} files)`);
      } else {
        accepted.push({
          key: nextFileKey++,
          file,
          status: "pending",
          previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
        });
      }
    }

    briefRef.current = null;
    setFiles((current) => [...current, ...accepted]);
    setFileNotice(rejected.join(". "));
  }

  function removeFile(key) {
    briefRef.current = null;
    setFiles((current) => {
      const target = current.find((f) => f.key === key);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((f) => f.key !== key);
    });
  }

  function setFileStatus(key, status) {
    setFiles((current) => current.map((f) => (f.key === key ? { ...f, status } : f)));
  }

  async function submitForm(event) {
    event.preventDefault();
    setError("");

    try {
      // Reuse the brief and uploads if the previous attempt got that far.
      if (!briefRef.current) {
        setStep("Saving your brief…");
        setFiles((current) => current.map((f) => ({ ...f, status: "pending" })));
        const { id } = await api("/api/briefs", { method: "POST", body: form });
        briefRef.current = { id, uploaded: new Set() };
      }
      const brief = briefRef.current;

      for (const item of files) {
        if (brief.uploaded.has(item.key)) continue;
        setStep(`Uploading ${item.file.name}…`);
        setFileStatus(item.key, "uploading");
        const formData = new FormData();
        formData.append("file", item.file);
        try {
          await api(`/api/briefs/${brief.id}/files`, { method: "POST", body: formData });
          brief.uploaded.add(item.key);
          setFileStatus(item.key, "done");
        } catch (uploadError) {
          setFileStatus(item.key, "error");
          throw uploadError;
        }
      }

      setStep("Starting your video…");
      const { ad } = await api(`/api/briefs/${brief.id}/generate`, { method: "POST" });
      briefRef.current = null;
      setResult(ad);
      refreshAccount();
      onAdCreated?.();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      if (err.code) {
        briefRef.current = null;
        refreshAccount();
      }
    } finally {
      setStep("");
    }
  }

  function startOver() {
    files.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
    briefRef.current = null;
    setForm(EMPTY_FORM);
    setFiles([]);
    setFileNotice("");
    setError("");
    setResult(null);
  }

  const images = files.filter((f) => f.previewUrl);
  const startFrameKey = files.find((f) => START_FRAME_TYPES.includes(f.file.type))?.key;
  const filesWithFrame = files.map((f) => ({ ...f, isStartFrame: f.key === startFrameKey }));
  const ratio = ASPECT_RATIOS.find((r) => r.id === form.aspectRatio) ?? ASPECT_RATIOS[0];

  return (
    <section className="section section-tint" id="create">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Create an ad</p>
          <h2>Tell us about your ad.</h2>
          <p>
            Describe your product, add your images, and pick a look. Your
            10-second video is generated in minutes, ready to download.
          </p>
          {canCreate && (
            <p className="allowance-pill">
              {account.usage.remaining} of {account.usage.limit} ads left this month
            </p>
          )}
        </div>

        {result ? (
          <GenerationResult ad={result} onDone={() => { refreshAccount(); onAdCreated?.(); }} onStartOver={startOver} />
        ) : !canCreate ? (
          <CreateGate />
        ) : (
          <div className="create-grid">
            <form className="create-form" onSubmit={submitForm}>
              <fieldset disabled={submitting}>
                <label>
                  Business or product name
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateForm}
                    placeholder="e.g. Northside Coffee Roasters"
                    maxLength={120}
                    required
                  />
                </label>

                <label>
                  What should the ad show?
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={updateForm}
                    placeholder="e.g. Freshly roasted beans pouring into a cup, steam rising in morning light, a barista smiling as they hand over a latte."
                    rows="4"
                    maxLength={2000}
                    required
                  />
                </label>

                <label>
                  Target audience
                  <input
                    name="audience"
                    value={form.audience}
                    onChange={updateForm}
                    placeholder="Who is this ad for?"
                    maxLength={300}
                    required
                  />
                </label>

                <div className="field-row">
                  <label>
                    Visual style
                    <select name="style" value={form.style} onChange={updateForm}>
                      {STYLES.map((style) => (
                        <option key={style}>{style}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Format
                    <select name="aspectRatio" value={form.aspectRatio} onChange={updateForm} disabled={Boolean(startFrameKey)}>
                      {ASPECT_RATIOS.map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                    <small className="field-hint">
                      {startFrameKey ? "Matches the shape of your opening photo." : ratio.hint}
                    </small>
                  </label>
                </div>
              </fieldset>

              <FileDropzone files={filesWithFrame} onAdd={addFiles} onRemove={removeFile} disabled={submitting} />
              {fileNotice && <p className="form-notice" role="alert">{fileNotice}.</p>}
              {error && <p className="form-error" role="alert">{error}</p>}

              <div className="form-actions">
                <button className="button button-primary" type="submit" disabled={submitting}>
                  {submitting ? step : "Generate my ad"}
                </button>
                <small className="field-hint">Uses 1 of your {account.usage.remaining} remaining ads.</small>
              </div>
            </form>

            <aside className="brief-panel" aria-label="Your ad at a glance">
              <div className={`brief-screen ratio-preview-${startFrameKey ? "photo" : ratio.id.replace(":", "-")}`}>
                {images[0] ? (
                  <img
                    src={(files.find((f) => f.key === startFrameKey) ?? images[0]).previewUrl}
                    alt=""
                    className="brief-cover"
                  />
                ) : (
                  <span className="brief-screen-icon" aria-hidden="true">▶</span>
                )}
                <div className="brief-screen-text">
                  <small>{form.style}</small>
                  <strong>{form.name || "Your product"}</strong>
                </div>
                <span className="duration">0:10 · 1080p</span>
              </div>

              {images.length > 1 && (
                <div className="brief-thumbs">
                  {images.slice(1, 5).map((img) => (
                    <img key={img.key} src={img.previewUrl} alt="" />
                  ))}
                </div>
              )}

              <div className="brief-content">
                <h3>Your ad at a glance</h3>
                <p><strong>Audience</strong>{form.audience || "—"}</p>
                <p><strong>Scene</strong>{form.description || "—"}</p>
                <p><strong>Opening shot</strong>{startFrameKey ? "Your photo" : "Generated from your description"}</p>
                <p><strong>Files attached</strong>{files.length ? `${files.length} of ${MAX_FILES}` : "None yet"}</p>
                <p><strong>Format</strong>10 seconds · 1080p · {startFrameKey ? "photo shape" : ratio.id}</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section className="section" id="faq">
      <div className="wrap faq-wrap">
        <div className="section-heading">
          <p className="kicker">FAQ</p>
          <h2>Common questions.</h2>
        </div>
        <div className="faq-list">
          {questions.map((item) => (
            <details key={item.question}>
              <summary>{item.question}<span aria-hidden="true">+</span></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function CallToAction() {
  return (
    <section className="wrap cta-section">
      <div className="cta-card">
        <p className="kicker kicker-light">Your next idea starts here</p>
        <h2>Give your product its close-up.</h2>
        <p>Share your brief and photos, and download a cinematic 10-second ad minutes later.</p>
        <a className="button button-white" href="#create">Create an ad</a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <a className="brand" href="#">
          <span className="brand-mark" aria-hidden="true">A</span>
          AdSpark
        </a>
        <p>Cinematic 10-second ads, exported in 1080p. <a className="inline-link" href="#support">Contact support</a></p>
        <span>© {new Date().getFullYear()} AdSpark</span>
      </div>
    </footer>
  );
}

function AccountNotice() {
  const { notice, setNotice } = useAccount();
  if (!notice) return null;
  return (
    <div className="toast" role="status">
      <span>{notice}</span>
      <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}>×</button>
    </div>
  );
}

export default function App() {
  const [libraryVersion, setLibraryVersion] = useState(0);
  return (
    <AccountProvider>
      <Navbar />
      <AccountNotice />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Pricing />
        <DevPromoCodes />
        <CreateAd onAdCreated={() => setLibraryVersion((n) => n + 1)} />
        <MyAds refreshKey={libraryVersion} />
        <FAQ />
        <SupportCenter />
        <DevSupportTickets />
        <CallToAction />
      </main>
      <Footer />
    </AccountProvider>
  );
}
