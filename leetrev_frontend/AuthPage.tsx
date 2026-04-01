import React, { useEffect, useMemo, useState } from "react";
import {
  getSupabaseAuthErrorMessage,
  getSupabaseAuthRedirectUrl,
  getSupabasePasswordResetUrl,
  isSupabaseConfigured,
  supabase,
} from "./supabase";

type AuthMode = "signin" | "signup";

interface AuthPageProps {
  mode: AuthMode;
}

function formatAuthError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Authentication failed.";

  if (/provider.*not enabled|unsupported provider|oauth/i.test(message)) {
    return `${message} Enable Google in Supabase Auth > Providers and verify the redirect URL is allowed.`;
  }

  return message;
}

export default function AuthPage({ mode }: AuthPageProps): React.ReactElement {
  const supabaseConfigured = useMemo(() => isSupabaseConfigured(), []);
  const splineSceneUrl =
    (
      import.meta.env.VITE_SPLINE_AUTH_SCENE_URL as string | undefined
    )?.trim() || "https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode";
  const [splineRuntimeReady, setSplineRuntimeReady] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      Boolean(window.customElements?.get("spline-viewer")),
  );
  const [splineRuntimeError, setSplineRuntimeError] = useState<string>("");

  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string>("");
  const [lastAuthEmailSentAt, setLastAuthEmailSentAt] = useState<number>(0);
  const EMAIL_SEND_COOLDOWN_MS = 60_000;

  useEffect(() => {
    if (!supabaseConfigured) return;

    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session;
      setIsSignedIn(Boolean(session));
      setUserEmail(session?.user?.email ?? "");
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setIsSignedIn(Boolean(session));
        setUserEmail(session?.user?.email ?? "");
        if (session) {
          setPassword("");
          setAuthMessage("");
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    const scriptId = "spline-viewer-runtime";
    if (document.getElementById(scriptId)) {
      setSplineRuntimeReady(
        Boolean(window.customElements?.get("spline-viewer")),
      );
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.type = "module";
    script.src =
      "https://unpkg.com/@splinetool/viewer@1.10.52/build/spline-viewer.js";
    script.onload = () => {
      setSplineRuntimeReady(true);
      setSplineRuntimeError("");
    };
    script.onerror = () => {
      setSplineRuntimeError(
        "Could not load Spline runtime. Check your internet or blocker settings.",
      );
    };
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    const callbackMessage = getSupabaseAuthErrorMessage();
    if (!callbackMessage) return;
    setAuthMessage(formatAuthError(new Error(callbackMessage)));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const previous = window.localStorage.getItem("leetrev-auth-email-sent-at");
    if (!previous) return;
    const value = Number(previous);
    if (Number.isFinite(value) && value > 0) {
      setLastAuthEmailSentAt(value);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lastAuthEmailSentAt > 0) {
      window.localStorage.setItem(
        "leetrev-auth-email-sent-at",
        String(lastAuthEmailSentAt),
      );
    }
  }, [lastAuthEmailSentAt]);

  function getEmailCooldownRemaining(): number {
    if (lastAuthEmailSentAt <= 0) return 0;
    const remaining =
      EMAIL_SEND_COOLDOWN_MS - (Date.now() - lastAuthEmailSentAt);
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  }

  function getAuthRateLimitMessage(): string {
    const seconds = getEmailCooldownRemaining();
    return seconds > 0
      ? `Too many requests. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`
      : "Too many requests. Please wait a moment before retrying.";
  }

  async function handleSignOut(): Promise<void> {
    setAuthBusy(true);
    setAuthMessage("");

    const { error } = await supabase.auth.signOut();
    if (error) setAuthMessage(error.message);

    setAuthBusy(false);
  }

  async function handleAuthSubmit(
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();

    if (!supabaseConfigured) {
      setAuthMessage(
        "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in leetrev_frontend/.env.local",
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
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;
        window.location.href = "/";
      } else {
        const redirectTo = getSupabaseAuthRedirectUrl();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectTo ?? undefined,
          },
        });

        if (error) throw error;

        setLastAuthEmailSentAt(Date.now());

        if (!data.session) {
          setAuthMessage(
            "Account created. Check your email for a verification link and follow the instructions to complete sign up.",
          );
        } else {
          window.location.href = "/";
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/rate limit|too many requests|email rate limit/i.test(message)) {
        setAuthMessage(getAuthRateLimitMessage());
      } else {
        setAuthMessage(formatAuthError(err));
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasswordReset(): Promise<void> {
    if (!supabaseConfigured) {
      setAuthMessage(
        "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in leetrev_frontend/.env.local",
      );
      return;
    }

    if (!email.trim()) {
      setAuthMessage(
        "Enter your email address to receive a password reset link.",
      );
      return;
    }

    const cooldownSeconds = getEmailCooldownRemaining();
    if (cooldownSeconds > 0) {
      setAuthMessage(getAuthRateLimitMessage());
      return;
    }

    setAuthBusy(true);
    setAuthMessage("");

    try {
      const redirectTo = getSupabasePasswordResetUrl();
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: redirectTo ?? undefined,
        },
      );

      if (error) throw error;
      setLastAuthEmailSentAt(Date.now());
      setAuthMessage(
        "Password reset email sent. Check your inbox and follow the link to reset your password.",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/rate limit|too many requests|email rate limit/i.test(message)) {
        setAuthMessage(getAuthRateLimitMessage());
      } else {
        setAuthMessage(formatAuthError(err));
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleGoogleAuth(): Promise<void> {
    if (!supabaseConfigured) {
      setAuthMessage(
        "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in leetrev_frontend/.env.local",
      );
      return;
    }

    setAuthBusy(true);
    setAuthMessage("");

    try {
      const redirectTo = getSupabaseAuthRedirectUrl();
      if (!redirectTo) {
        throw new Error(
          "Could not determine Supabase redirect URL for Google sign-in.",
        );
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) throw error;
    } catch (err) {
      setAuthMessage(formatAuthError(err));
      setAuthBusy(false);
    }
  }

  const heading = mode === "signin" ? "Sign In" : "Create Account";
  const googleLabel =
    mode === "signin" ? "Sign in with Google" : "Sign up with Google";
  const switchHref = mode === "signin" ? "/signup" : "/signin";
  const switchLabel =
    mode === "signin"
      ? "Need an account? Create one"
      : "Already have an account? Sign in";
  const emailCooldownRemaining = getEmailCooldownRemaining();

  return (
    <div className="auth-page">
      <div className="auth-page-shell">
        <div className="auth-spline-panel" aria-hidden="true">
          {splineRuntimeReady ? (
            React.createElement("spline-viewer", {
              url: splineSceneUrl,
              class: "auth-spline-viewer",
              style: {
                width: "100%",
                height: "100%",
                minHeight: "560px",
                display: "block",
              },
            })
          ) : (
            <div className="auth-spline-fallback">Loading animation...</div>
          )}

          {splineRuntimeError && (
            <div className="auth-spline-fallback auth-spline-error">
              {splineRuntimeError}
            </div>
          )}
        </div>

        <div className="auth-modal auth-page-modal">
          <div className="auth-page-links">
            <a
              className={`auth-page-link ${mode === "signin" ? "active" : ""}`}
              href="/signin"
            >
              Sign In
            </a>
            <a
              className={`auth-page-link ${mode === "signup" ? "active" : ""}`}
              href="/signup"
            >
              Sign Up
            </a>
          </div>

          <div className="auth-head">
            <div>
              <div className="auth-title">{heading}</div>
              <div className="auth-subtitle">
                Use Google or Supabase email auth
              </div>
            </div>
            <a className="auth-page-back" href="/">
              Back
            </a>
          </div>

          {isSignedIn ? (
            <div className="auth-signed-in-box">
              <div className="auth-msg auth-msg-ok">
                Signed in as {userEmail || "your account"}.
              </div>
              <div className="auth-signed-in-actions">
                <a className="auth-submit auth-submit-link" href="/">
                  Go to Workspace
                </a>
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
              </div>
            </div>
          ) : (
            <>
              <button
                className="auth-oauth-btn"
                type="button"
                disabled={authBusy || !supabaseConfigured}
                onClick={() => {
                  void handleGoogleAuth();
                }}
              >
                {authBusy ? "Redirecting..." : googleLabel}
              </button>

              <div className="auth-divider">
                <span>or continue with email</span>
              </div>

              <form
                className="auth-form"
                onSubmit={(e) => {
                  void handleAuthSubmit(e);
                }}
              >
                <label className="auth-label" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  className="auth-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />

                <label className="auth-label" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  className="auth-input"
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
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
                    : mode === "signin"
                      ? "Sign In"
                      : "Create Account"}
                </button>
              </form>

              <div className="auth-footer">
                {mode === "signin" && (
                  <button
                    type="button"
                    className="auth-forgot"
                    disabled={
                      authBusy ||
                      !supabaseConfigured ||
                      emailCooldownRemaining > 0
                    }
                    onClick={() => {
                      void handlePasswordReset();
                    }}
                  >
                    {emailCooldownRemaining > 0
                      ? `Forgot password? (${emailCooldownRemaining}s)`
                      : "Forgot password?"}
                  </button>
                )}
                <a className="auth-switch" href={switchHref}>
                  {switchLabel}
                </a>
              </div>
            </>
          )}

          {!supabaseConfigured && (
            <div className="auth-msg auth-msg-error">
              Missing env. Create `leetrev_frontend/.env.local` and add Supabase
              URL + anon key.
            </div>
          )}

          {authMessage && (
            <div
              className={`auth-msg ${/(created|sent|check your email|verification)/i.test(authMessage) ? "auth-msg-ok" : "auth-msg-error"}`}
            >
              {authMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
