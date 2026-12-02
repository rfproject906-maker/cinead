import { useEffect, useRef, useState } from "react";
import { plans, formatEuro, perAdLabel } from "../shared/plans.js";
import { MAX_FILES, MAX_FILE_BYTES, ACCEPTED_EXTENSIONS, isAcceptedFile, formatBytes } from "../shared/uploads.js";

const STYLES = [
  "Premium and elegant",
  "Bold and energetic",
  "Warm and friendly",
  "Playful and colorful",
  "Minimal and modern",
];

const questions = [
  {
    question: "How long are the ads?",
    answer: "Each ad is 10 seconds long and exported in 1080p.",
  },
  {
    question: "What can I upload?",
    answer: `Your logo, product photos, brand guidelines, scripts or anything else that helps: images (JPG, PNG, WebP, GIF, SVG, HEIC), PDFs, documents, presentations, short video or audio clips and ZIP files. Up to ${MAX_FILES} files per ad, 5 MB each.`,
  },
  {
    question: "How do the monthly plans work?",
    answer:
      "Each plan is a monthly subscription with a set number of ads per month. It renews automatically each month until cancelled. Payments are handled securely by Stripe.",
  },
  {
    question: "Can I cancel my plan?",
    answer: "Yes. Plans renew monthly until cancelled, and cancelling stops future renewals.",
  },
];

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    ["#features", "Features"],
    ["#how-it-works", "How it works"],
    ["#pricing", "Pricing"],
    ["#create", "Create"],
    ["#faq", "FAQ"],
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
          <a className="button button-primary mobile-cta" href="#create" onClick={closeMenu}>
            Create an ad
          </a>
        </div>

        <a className="button button-primary desktop-cta" href="#create">
          Create an ad
        </a>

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
            images and files, choose a style, and we take it from there.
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
    ["03", "Choose a style and submit", "Pick a mood that suits your brand. Your ad is made as a 10-second, 1080p video."],
  ];

  return (
    <section className="section section-tint" id="how-it-works">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">How it works</p>
          <h2>From a short brief to a finished ad.</h2>
          <p>No editing software needed. Three steps and your brief is in.</p>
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
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [error, setError] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("checkout");
    if (status === "success" || status === "cancelled") {
      const plan = plans.find((p) => p.id === params.get("plan"));
      setCheckoutStatus({ status, plan });
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }

    // Re-enable the buttons if the visitor comes back from Stripe with the browser back button.
    function resetLoading(event) {
      if (event.persisted) setLoadingPlan(null);
    }
    window.addEventListener("pageshow", resetLoading);
    return () => window.removeEventListener("pageshow", resetLoading);
  }, []);

  async function subscribe(plan) {
    setError("");
    setLoadingPlan(plan.id);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Could not start checkout. Please try again.");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err.message || "Could not start checkout. Please try again.");
      setLoadingPlan(null);
    }
  }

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
              <>
                <strong>Thank you, your subscription is active.</strong>
                <span>
                  {checkoutStatus.plan
                    ? `You're on the ${checkoutStatus.plan.name} plan with ${checkoutStatus.plan.adsPerMonth} ads per month. `
                    : ""}
                  A receipt is on its way to your email.
                </span>
              </>
            ) : (
              <>
                <strong>Checkout was cancelled.</strong>
                <span>You have not been charged. Pick a plan whenever you're ready.</span>
              </>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => setCheckoutStatus(null)}>×</button>
          </div>
        )}

        <div className="pricing-grid">
          {plans.map((plan) => (
            <article
              className={`price-card ${plan.recommended ? "price-card-featured" : ""}`}
              key={plan.id}
            >
              {plan.recommended && <span className="recommend-badge">Recommended</span>}
              <h3>{plan.name}</h3>
              <p className="plan-description">{plan.description}</p>
              <p className="price">
                {formatEuro(plan.priceCents)}<span> / month</span>
              </p>
              <div className="plan-allowance">
                <strong>{plan.adsPerMonth} ads per month</strong>
                <span>{perAdLabel(plan)}</span>
              </div>
              <ul className="plan-list">
                <li>10-second video ads</li>
                <li>1080p export</li>
                <li>Monthly ad allowance</li>
              </ul>
              <button
                type="button"
                className={`button ${plan.recommended ? "button-primary" : "button-ghost"} button-full`}
                onClick={() => subscribe(plan)}
                disabled={loadingPlan !== null}
              >
                {loadingPlan === plan.id ? "Opening checkout…" : `Subscribe to ${plan.name}`}
              </button>
            </article>
          ))}
        </div>

        {error && (
          <p className="checkout-error" role="alert">{error}</p>
        )}

        <p className="pricing-note">
          Plans renew monthly until cancelled. Payments are processed
          securely by Stripe.
        </p>
      </div>
    </section>
  );
}


const EMPTY_FORM = {
  name: "",
  email: "",
  description: "",
  audience: "",
  style: STYLES[0],
};

let nextFileKey = 1;

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

async function uploadFile(briefId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`/api/briefs/${briefId}/files`, { method: "POST", body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Could not upload ${file.name}.`);
  return data;
}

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
        <span>Images, PDFs, documents, presentations, short clips or ZIP files</span>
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

function CreateAd() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [files, setFiles] = useState([]);
  const [fileNotice, setFileNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  // Free image previews when the component goes away.
  useEffect(() => () => filesRef.current.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl)), []);

  function updateForm(event) {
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

    setFiles((current) => [...current, ...accepted]);
    setFileNotice(rejected.join(". "));
  }

  function removeFile(key) {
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
    setSubmitting(true);
    setFiles((current) => current.map((f) => ({ ...f, status: "pending" })));

    try {
      const { id } = await postJSON("/api/briefs", form);

      for (const item of files) {
        setFileStatus(item.key, "uploading");
        try {
          await uploadFile(id, item.file);
          setFileStatus(item.key, "done");
        } catch (uploadError) {
          setFileStatus(item.key, "error");
          throw uploadError;
        }
      }

      const result = await postJSON(`/api/briefs/${id}/submit`);
      setSubmitted({ ...form, files: result.files });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    files.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
    setForm(EMPTY_FORM);
    setFiles([]);
    setFileNotice("");
    setError("");
    setSubmitted(null);
  }

  const images = files.filter((f) => f.previewUrl);

  return (
    <section className="section section-tint" id="create">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Create an ad</p>
          <h2>Tell us about your ad.</h2>
          <p>
            Describe your product, add your images and files, and pick a look.
            Everything you upload is attached to your ad.
          </p>
        </div>

        {submitted ? (
          <div className="submitted-card" role="status">
            <span className="submitted-icon" aria-hidden="true">✓</span>
            <h3>Your ad brief is in.</h3>
            <p>
              We saved your brief for <strong>{submitted.name}</strong>
              {submitted.files.length > 0
                ? ` along with ${submitted.files.length} ${submitted.files.length === 1 ? "file" : "files"}`
                : ""}
              . We'll reach you at <strong>{submitted.email}</strong> about your ad.
            </p>
            {submitted.files.length > 0 && (
              <ul className="submitted-files">
                {submitted.files.map((f, index) => (
                  <li key={`${f.name}-${index}`}>{f.name} <span>{formatBytes(f.size)}</span></li>
                ))}
              </ul>
            )}
            <button className="button button-ghost" type="button" onClick={startOver}>
              Create another ad
            </button>
          </div>
        ) : (
          <div className="create-grid">
            <form className="create-form" onSubmit={submitForm}>
              <fieldset disabled={submitting}>
                <div className="field-row">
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
                    Email
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={updateForm}
                      placeholder="you@company.com"
                      autoComplete="email"
                      required
                    />
                  </label>
                </div>

                <label>
                  Short description
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={updateForm}
                    placeholder="What do you offer, and what should the ad say?"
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

                <label>
                  Visual style
                  <select name="style" value={form.style} onChange={updateForm}>
                    {STYLES.map((style) => (
                      <option key={style}>{style}</option>
                    ))}
                  </select>
                </label>
              </fieldset>

              <FileDropzone files={files} onAdd={addFiles} onRemove={removeFile} disabled={submitting} />
              {fileNotice && <p className="form-notice" role="alert">{fileNotice}.</p>}
              {error && <p className="form-error" role="alert">{error}</p>}

              <div className="form-actions">
                <button className="button button-primary" type="submit" disabled={submitting}>
                  {submitting ? "Sending your brief…" : "Create my ad"}
                </button>
              </div>
            </form>

            <aside className="brief-panel" aria-label="Your ad at a glance">
              <div className="brief-screen">
                {images[0] ? (
                  <img src={images[0].previewUrl} alt="" className="brief-cover" />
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
                <p><strong>Description</strong>{form.description || "—"}</p>
                <p><strong>Files attached</strong>{files.length ? `${files.length} of ${MAX_FILES}` : "None yet"}</p>
                <p><strong>Format</strong>10 seconds · 1080p</p>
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
        <p>Share your brief and files, and get a cinematic 10-second ad.</p>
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
        <p>Cinematic 10-second ads, exported in 1080p.</p>
        <span>© {new Date().getFullYear()} AdSpark</span>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Pricing />
        <CreateAd />
        <FAQ />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}
