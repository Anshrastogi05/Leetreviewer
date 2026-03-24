import React, { useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "./supabase";

type ViewMode = "workspace" | "history";

interface HeaderProps {
  connected: boolean;
  reviewsToday?: number;
  reviewLimit?: number;
  activeView: ViewMode;
  onSwitchView: (view: ViewMode) => void;
}

type AuthMode = "signin" | "signup";

export default function Header({
  connected,
  reviewsToday = 4,
  reviewLimit = 50,
  activeView,
  onSwitchView,
}: HeaderProps): React.ReactElement {
  const safeLimit = reviewLimit > 0 ? reviewLimit : 1;
  const safeUsed = Math.max(0, Math.min(reviewsToday, safeLimit));
  const usagePct = (safeUsed / safeLimit) * 100;

  const supabaseConfigured = useMemo(() => isSupabaseConfigured(), []);

  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>("");

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string>("");

  useEffect(() => {
    if (!supabaseConfigured) return;

    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session;
      setIsSignedIn(Boolean(session));
      setUserEmail(session?.user?.email ?? "");
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session));
      setUserEmail(session?.user?.email ?? "");

      if (session) {
        setShowAuthModal(false);
        setPassword("");
        setAuthMessage("");
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  async function handleSignOut(): Promise<void> {
    setAuthBusy(true);
    setAuthMessage("");

    const { error } = await supabase.auth.signOut();
    if (error) setAuthMessage(error.message);

    setAuthBusy(false);
  }

  async function handleAuthSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();

    if (!supabaseConfigured) {
      setAuthMessage(
        "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in leetrev_frontend/.env.local"
      );
      return;
    }

    if (!email.trim() || !password.trim()) {
      setAuthMessage("Email and password are required.");
      return;
    }

    setAuthBusy(true);
    setAuthMessage("");

    try {
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        if (!data.session) {
          setAuthMessage("Account created. Please confirm your email, then sign in.");
        }
      }
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleGoogleAuth(): Promise<void> {
    if (!supabaseConfigured) {
      setAuthMessage(
        "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in leetrev_frontend/.env.local"
      );
      return;
    }

    setAuthBusy(true);
    setAuthMessage("");

    try {
      const redirectTo =
        (import.meta.env.VITE_SUPABASE_REDIRECT_URL as string | undefined)?.trim()
        || window.location.origin;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (error) throw error;
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : "Google sign-in failed.");
      setAuthBusy(false);
    }
  }

  function openAuthModal(mode: AuthMode): void {
    setAuthMode(mode);
    setAuthMessage("");
    setShowAuthModal(true);
  }

  return (
    <>
      <header className="lr-header">
        <div className="lr-logo">
          <div className="lr-icon">{"\u26A1"}</div>
          <div>
            <div className="lr-title">LeetReview</div>
            <div className="lr-sub">AI-POWERED CODE REVIEWER</div>
          </div>
        </div>

        <div className="lr-top-actions">
          <div className="usage-wrap">
            <div className="usage-label">
              DAILY REVIEWS <span className="usage-count">{safeUsed} / {safeLimit}</span>
            </div>
            <div className="usage-bar">
              <div className="usage-fill" style={{ width: `${usagePct}%` }} />
            </div>
          </div>

          <span className="plan-pill">FREE</span>
          <button className="head-btn upgrade-btn" type="button">Upgrade</button>

          <div className="head-nav">
            <button
              className={`head-nav-btn ${activeView === "workspace" ? "active" : ""}`}
              type="button"
              onClick={() => onSwitchView("workspace")}
            >
              Workspace
            </button>
            <button
              className={`head-nav-btn ${activeView === "history" ? "active" : ""}`}
              type="button"
              onClick={() => onSwitchView("history")}
            >
              History
            </button>
          </div>

          <span className={`auth-pill ${isSignedIn ? "online" : "offline"}`}>
            {isSignedIn ? (userEmail || "Signed in") : "Not signed in"}
          </span>

          {isSignedIn ? (
            <button
              className="head-btn signout-btn"
              type="button"
              disabled={authBusy}
              onClick={() => {
                void handleSignOut();
              }}
            >
              {authBusy ? "Signing out..." : "Sign Out"}
            </button>
          ) : (
            <button
              className="head-btn signin-btn"
              type="button"
              onClick={() => openAuthModal("signin")}
            >
              Sign In
            </button>
          )}

          <div className={`lr-status ${connected ? "online" : "offline"}`}>
            <span className="lr-dot" />
            {connected ? "GPT-4o CONNECTED" : "SERVER OFFLINE"}
          </div>
        </div>
      </header>

      {showAuthModal && (
        <div
          className="auth-backdrop"
          onClick={() => {
            if (!authBusy) setShowAuthModal(false);
          }}
        >
          <div
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="auth-head">
              <div>
                <div className="auth-title">
                  {authMode === "signin" ? "Sign In" : "Create Account"}
                </div>
                <div className="auth-subtitle">Use Google or Supabase email auth</div>
              </div>
              <button
                className="auth-close"
                type="button"
                onClick={() => setShowAuthModal(false)}
                disabled={authBusy}
              >
                x
              </button>
            </div>

            <button
              className="auth-oauth-btn"
              type="button"
              disabled={authBusy || !supabaseConfigured}
              onClick={() => {
                void handleGoogleAuth();
              }}
            >
              Continue with Google
            </button>

            <div className="auth-divider">
              <span>or continue with email</span>
            </div>

            <form className="auth-form" onSubmit={(e) => { void handleAuthSubmit(e); }}>
              <label className="auth-label" htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                className="auth-input"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />

              <label className="auth-label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="auth-input"
                type="password"
                autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />

              <button
                className="auth-submit"
                type="submit"
                disabled={authBusy || !supabaseConfigured}
              >
                {authBusy
                  ? "Please wait..."
                  : authMode === "signin"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </form>

            <button
              className="auth-switch"
              type="button"
              disabled={authBusy}
              onClick={() => setAuthMode((m) => (m === "signin" ? "signup" : "signin"))}
            >
              {authMode === "signin"
                ? "Need an account? Create one"
                : "Already have an account? Sign in"}
            </button>

            {!supabaseConfigured && (
              <div className="auth-msg auth-msg-error">
                Missing env. Create `leetrev_frontend/.env.local` and add Supabase URL + anon key.
              </div>
            )}

            {authMessage && (
              <div className={`auth-msg ${authMessage.includes("created") ? "auth-msg-ok" : "auth-msg-error"}`}>
                {authMessage}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
