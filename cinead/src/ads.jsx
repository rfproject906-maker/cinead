import { useEffect, useState } from "react";
import { api, useAccount } from "./account.jsx";

const POLL_MS = 5000;

function elapsedLabel(since) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(since).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

// Keeps an ad up to date while its video is being generated.
export function useLiveAd(initialAd, onReady) {
  const [ad, setAd] = useState(initialAd);
  const [, tick] = useState(0);

  useEffect(() => setAd(initialAd), [initialAd]);

  useEffect(() => {
    if (ad?.status !== "generating") return undefined;
    let stopped = false;
    const clock = setInterval(() => tick((n) => n + 1), 1000);
    const poll = setInterval(async () => {
      try {
        const { ad: next } = await api(`/api/ads/${ad.id}`);
        if (stopped) return;
        setAd(next);
        if (next.status !== "generating") onReady?.(next);
      } catch {
        // Keep trying on the next tick.
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(clock);
      clearInterval(poll);
    };
  }, [ad?.id, ad?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  return ad;
}

export function AdVideo({ ad, large = false }) {
  const ratioClass = `ratio-${(ad.aspectRatio || "16:9").replace(":", "-")}`;

  if (ad.status === "ready") {
    return (
      <div className={`ad-video ${ratioClass} ${large ? "ad-video-large" : ""}`}>
        <video src={ad.videoUrl} controls playsInline preload="metadata" loop />
      </div>
    );
  }

  if (ad.status === "failed") {
    return (
      <div className={`ad-video ad-video-state ${ratioClass}`}>
        <span className="ad-state-icon ad-state-failed" aria-hidden="true">!</span>
        <strong>Video couldn't be made</strong>
        <small>{ad.error}</small>
      </div>
    );
  }

  return (
    <div className={`ad-video ad-video-state ad-video-generating ${ratioClass}`}>
      <span className="spinner" aria-hidden="true" />
      <strong>Generating your ad</strong>
      <small>Usually 2–5 minutes · {elapsedLabel(ad.createdAt)}</small>
    </div>
  );
}

export function DownloadButton({ ad, className = "button button-primary" }) {
  if (ad.status !== "ready") return null;
  return (
    <a className={className} href={ad.downloadUrl} download>
      <span aria-hidden="true">↓</span>&nbsp;Download MP4
    </a>
  );
}

function AdCard({ ad: initialAd, onChange }) {
  const ad = useLiveAd(initialAd, onChange);
  return (
    <article className="ad-card">
      <AdVideo ad={ad} />
      <div className="ad-card-body">
        <div>
          <h3>{ad.title}</h3>
          <small>
            {ad.aspectRatio} · {new Date(ad.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </small>
        </div>
        <DownloadButton ad={ad} className="button button-ghost button-small" />
      </div>
    </article>
  );
}

export function MyAds({ refreshKey }) {
  const { user, refreshAccount } = useAccount();
  const [ads, setAds] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setAds(null);
      return;
    }
    let cancelled = false;
    api("/api/ads")
      .then((data) => !cancelled && setAds(data.ads))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [user, refreshKey]);

  if (!user) return null;

  return (
    <section className="section" id="my-ads">
      <div className="wrap">
        <div className="section-heading">
          <p className="kicker">Your library</p>
          <h2>My ads</h2>
          <p>Every ad you create is saved here. Watch them again or download the MP4 any time.</p>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {ads === null && !error && <p className="muted-note">Loading your ads…</p>}
        {ads?.length === 0 && (
          <div className="empty-library">
            <strong>No ads yet.</strong>
            <span>Your first ad shows up here as soon as you create it.</span>
            <a className="button button-primary button-small" href="#create">Create an ad</a>
          </div>
        )}
        {ads?.length > 0 && (
          <div className="ad-grid">
            {ads.map((ad) => (
              <AdCard key={ad.id} ad={ad} onChange={() => refreshAccount()} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
