import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  AuthError,
  MissingIdentityError,
  getUser,
  handleAuthCallback,
  login,
  logout,
  onAuthChange,
  requestPasswordRecovery,
  signup,
  updateUser,
} from "@netlify/identity";

const AccountContext = createContext(null);

export function useAccount() {
  return useContext(AccountContext);
}

export async function api(url, { method = "GET", body } = {}) {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || "Something went wrong. Please try again.");
    error.status = res.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

function authMessage(error) {
  if (error instanceof MissingIdentityError) return "Accounts aren't available right now. Please try again later.";
  if (error instanceof AuthError) {
    if (error.status === 401) return "Wrong email or password.";
    if (error.status === 403) return "New signups are closed right now.";
    if (error.status === 422) return error.message || "Check your email and password (at least 8 characters).";
    if (error.status === 429) return "Too many attempts. Check your inbox or try again in a few minutes.";
    if (/not confirmed/i.test(error.message)) return "Please confirm your email first. Check your inbox for the link.";
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState(null); // { mode, notice, afterLogin }
  const [notice, setNotice] = useState("");
  const afterLoginRef = useRef(null);

  const refreshAccount = useCallback(async () => {
    try {
      const data = await api("/api/account");
      setAccount(data);
      return data;
    } catch (error) {
      if (error.status === 401) setAccount(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const result = await handleAuthCallback();
        if (result?.type === "confirmation") setNotice("Your email is confirmed and you're logged in.");
        if (result?.type === "recovery") setModal({ mode: "reset" });
        if (result) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (error) {
        setNotice(authMessage(error));
      }
      const current = await getUser();
      if (cancelled) return;
      setUser(current);
      if (current) await refreshAccount();
      if (!cancelled) setReady(true);
    }

    start();
    const unsubscribe = onAuthChange((event, nextUser) => {
      setUser(nextUser ?? null);
      if (nextUser) refreshAccount();
      else setAccount(null);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [refreshAccount]);

  const openAuth = useCallback((mode = "login", options = {}) => {
    afterLoginRef.current = options.afterLogin ?? null;
    setModal({ mode, notice: options.notice ?? "" });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } catch {
      // The session is cleared locally either way.
    }
    setUser(null);
    setAccount(null);
  }, []);

  async function finishLogin(nextUser) {
    setUser(nextUser);
    setModal(null);
    await refreshAccount();
    const next = afterLoginRef.current;
    afterLoginRef.current = null;
    if (next) next();
  }

  const value = { user, account, ready, refreshAccount, openAuth, signOut, notice, setNotice };

  return (
    <AccountContext.Provider value={value}>
      {children}
      {modal && (
        <AuthModal
          initialMode={modal.mode}
          intro={modal.notice}
          onClose={() => setModal(null)}
          onLoggedIn={finishLogin}
        />
      )}
    </AccountContext.Provider>
  );
}

function AuthModal({ initialMode, intro, onClose, onLoggedIn }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const firstField = useRef(null);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    firstField.current?.focus();
  }, [mode, message]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") closeRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "login") {
        await onLoggedIn(await login(form.email.trim(), form.password));
      } else if (mode === "signup") {
        const created = await signup(form.email.trim(), form.password, { full_name: form.name.trim() });
        if (created.emailVerified) {
          await onLoggedIn(created);
        } else {
          setMessage(`Almost there. We sent a confirmation link to ${form.email.trim()}. Open it to activate your account.`);
        }
      } else if (mode === "forgot") {
        await requestPasswordRecovery(form.email.trim());
        setMessage("If an account exists for that email, a reset link is on its way.");
      } else if (mode === "reset") {
        await onLoggedIn(await updateUser({ password: form.password }));
      }
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    login: "Welcome back",
    signup: "Create your account",
    forgot: "Reset your password",
    reset: "Choose a new password",
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
        <span className="brand-mark modal-mark" aria-hidden="true">A</span>
        <h2 id="auth-title">{titles[mode]}</h2>
        {intro && mode !== "reset" && <p className="modal-intro">{intro}</p>}

        {(mode === "login" || mode === "signup") && (
          <div className="auth-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => switchMode("login")}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => switchMode("signup")}>Sign up</button>
          </div>
        )}

        {message ? (
          <p className="auth-message" role="status">{message}</p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {mode === "signup" && (
              <label>
                Name
                <input ref={firstField} name="name" value={form.name} onChange={update} autoComplete="name" placeholder="Your name" required />
              </label>
            )}
            {mode !== "reset" && (
              <label>
                Email
                <input
                  ref={mode === "signup" ? undefined : firstField}
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={update}
                  autoComplete="email"
                  placeholder="you@company.com"
                  required
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label>
                {mode === "reset" ? "New password" : "Password"}
                <input
                  ref={mode === "reset" ? firstField : undefined}
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={update}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={8}
                  placeholder={mode === "login" ? "Your password" : "At least 8 characters"}
                  required
                />
              </label>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : { login: "Log in", signup: "Create account", forgot: "Send reset link", reset: "Save password" }[mode]}
            </button>
          </form>
        )}

        {mode === "login" && !message && (
          <button type="button" className="auth-link" onClick={() => switchMode("forgot")}>Forgot your password?</button>
        )}
        {(mode === "forgot" || message) && mode !== "reset" && (
          <button type="button" className="auth-link" onClick={() => switchMode("login")}>Back to log in</button>
        )}
      </div>
    </div>
  );
}
