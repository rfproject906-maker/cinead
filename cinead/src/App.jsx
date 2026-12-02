jsx


import { useState } from "react";

const plans = [
  {
    name: "Starter",
    price: "€19",
    ads: "7 ads",
    perAd: "€2.71 per ad",
    description: "A simple place to start.",
  },
  {
    name: "Creator",
    price: "€39",
    ads: "15 ads",
    perAd: "€2.60 per ad",
    description: "For creating ads throughout the month.",
    recommended: true,
  },
  {
    name: "Studio",
    price: "€69",
    ads: "30 ads",
    perAd: "€2.30 per ad",
    description: "More room for regular campaigns.",
  },
];

const questions = [
  {
    question: "How long are the ads?",
    answer: "Each ad is designed to be 10 seconds long and exported in 1080p.",
  },
  {
    question: "Does the demo generate a real video?",
    answer:
      "No. The demo form previews the information in your brief. AI video generation is not connected.",
  },
  {
    question: "How do the monthly plans work?",
    answer:
      "Each plan includes a set number of ads per month and is described as renewing monthly until cancelled. Billing is not connected in this demo.",
  },
  {
    question: "Do unused ads roll over?",
    answer:
      "Rollover rules have not been defined for this demo.",
  },
  {
    question: "Can I cancel a plan here?",
    answer:
      "The plans are described as cancellable, but billing and cancellation are not connected in this demo.",
  },
];

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    ["#features", "Features"],
    ["#how-it-works", "How it works"],
    ["#pricing", "Pricing"],
    ["#demo", "Demo"],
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
          <a className="button button-dark mobile-cta" href="#demo" onClick={closeMenu}>
            Create an ad
          </a>
        </div>

        <a className="button button-dark desktop-cta" href="#demo">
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
            designed to be 10 seconds long and exported in 1080p.
          </p>

          <div className="hero-actions">
            <a className="button button-dark" href="#demo">Create an ad</a>
            <a className="button button-light" href="#pricing">See pricing</a>
          </div>

          <p className="hero-note">
            Plans start at €19/month for 7 ads.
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
            aria-label="Illustration of a cinematic video frame, not a generated ad"
          >
            <div className="screen-label">ADSPARK · CONCEPT FRAME</div>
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
          <p className="preview-caption">
            Concept illustration only — no video has been generated.
          </p>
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
      text: "Shape a short ad around a hook, a product moment, and a call to action.",
    },
    {
      icon: "▣",
      title: "1080p export",
      text: "Get a 1080p video export, ready to review before you use it.",
    },
  ];

  return (
    <section className="section" id="features">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Made for your next campaign</p>
          <h2>A short ad with a clear point of view.</h2>
          <p>
            Start with your product and the story you want to tell. Choose a
            style, then review your brief.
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
    ["02", "Choose a visual style", "Pick a mood that suits your brand and the story you want to tell."],
    ["03", "Review your ad brief", "The planned format is a 10-second video exported in 1080p."],
  ];

  return (
    <section className="section section-tint" id="how-it-works">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">How it works</p>
          <h2>From a short brief to a clear idea.</h2>
          <p>
            No editing software is needed to try the demo brief. Video generation
            is not connected yet.
          </p>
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

        <a className="text-link" href="#demo">Try the demo form <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}

function Pricing() {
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

        <div className="pricing-grid">
          {plans.map((plan) => (
            <article
              className={`price-card ${plan.recommended ? "price-card-featured" : ""}`}
              key={plan.name}
            >
              {plan.recommended && <span className="recommend-badge">Recommended</span>}
              <h3>{plan.name}</h3>
              <p className="plan-description">{plan.description}</p>
              <p className="price">
                {plan.price}<span> / month</span>
              </p>
              <div className="plan-allowance">
                <strong>{plan.ads} per month</strong>
                <span>{plan.perAd}</span>
              </div>
              <ul className="plan-list">
                <li>10-second video ads</li>
                <li>1080p export</li>
                <li>Monthly ad allowance</li>
              </ul>
              <a className={`button ${plan.recommended ? "button-white" : "button-dark"} button-full`} href="#demo">
                Try the demo
              </a>
            </article>
          ))}
        </div>

        <p className="pricing-note">
          Plans renew monthly until cancelled. Billing and cancellation are not
          connected in this demo.
        </p>
      </div>
    </section>
  );
}

function Demo() {
  const [form, setForm] = useState({
    name: "",
    description: "",
    audience: "",
    style: "Premium and elegant",
  });
  const [brief, setBrief] = useState(null);

  function updateForm(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function submitForm(event) {
    event.preventDefault();
    setBrief({ ...form });
  }

  function resetForm() {
    setForm({
      name: "",
      description: "",
      audience: "",
      style: "Premium and elegant",
    });
    setBrief(null);
  }

  return (
    <section className="section section-tint" id="demo">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Demo form</p>
          <h2>Try writing an ad brief.</h2>
          <p>
            This form only previews your brief in this browser. It does not
            create a video or send or save your information.
          </p>
        </div>

        <div className="demo-grid">
          <form className="demo-form" onSubmit={submitForm}>
            <label>
              Business or product name
              <input
                name="name"
                value={form.name}
                onChange={updateForm}
                placeholder="e.g. Northside Coffee Roasters"
                required
              />
            </label>

            <label>
              Short description
              <textarea
                name="description"
                value={form.description}
                onChange={updateForm}
                placeholder="What do you offer?"
                rows="4"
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
                required
              />
            </label>

            <label>
              Visual style
              <select name="style" value={form.style} onChange={updateForm}>
                <option>Premium and elegant</option>
                <option>Bold and energetic</option>
                <option>Warm and friendly</option>
                <option>Playful and colorful</option>
                <option>Minimal and modern</option>
              </select>
            </label>

            <div className="form-actions">
              <button className="button button-dark" type="submit">Preview my brief</button>
              <button className="button button-light" type="button" onClick={resetForm}>Reset</button>
            </div>
          </form>

          <aside className="brief-panel" aria-live="polite">
            <div className="empty-video">
              <span className="empty-video-icon" aria-hidden="true">▶</span>
              <strong>No video generated</strong>
              <span>This is a demo preview.</span>
            </div>

            {brief ? (
              <div className="brief-content">
                <h3>Your brief <span>(demo only)</span></h3>
                <p><strong>Name</strong>{brief.name}</p>
                <p><strong>Description</strong>{brief.description}</p>
                <p><strong>Audience</strong>{brief.audience}</p>
                <p><strong>Visual style</strong>{brief.style}</p>
                <p><strong>Planned format</strong>10 seconds · 1080p</p>
              </div>
            ) : (
              <p className="brief-hint">
                Fill out the form to see your brief here. No video is created.
              </p>
            )}
          </aside>
        </div>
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
        <p>
          Try the demo brief and explore the idea for a cinematic 10-second ad.
        </p>
        <a className="button button-white" href="#demo">Try the demo</a>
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
        <p>Cinematic 10-second ad concepts, exported in 1080p.</p>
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
        <Demo />
        <FAQ />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}