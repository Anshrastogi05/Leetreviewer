import React, { useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "./supabase";

function formatAuthError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Authentication failed.";
  return message.replace(/\+/g, " ").trim();
}

export default function ResetPasswordPage(): React.ReactElement {
  const supabaseConfigured = useMemo(() => isSupabaseConfigured(), []);
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<string>("");
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [sessionReady, setSessionReady] = useState<boolean>(false);

  useEffect(() => {
    if (!supabaseConfigured) return;

    let mounted = true;
    void supabase.auth.getSession().then(({ error }) => {
      if (!mounted) return;
      if (error) {
        setAuthMessage(formatAuthError(error));
        setIsSuccess(false);
      }
      setSessionReady(true);
    });

    return () => {
      mounted = false;
    };
  }, [supabaseConfigured]);

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    e.preventDefault();
    if (!supabaseConfigured) {
      setAuthMessage("Missing Supabase configuration.");
      setIsSuccess(false);
      return;
    }

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setAuthMessage("Both password fields are required.");
      setIsSuccess(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setAuthMessage("Passwords do not match.");
      setIsSuccess(false);
      return;
    }

    if (newPassword.length < 6) {
      setAuthMessage("Password must be at least 6 characters.");
      setIsSuccess(false);
      return;
    }

    setBusy(true);
    setAuthMessage("");

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setAuthMessage(
        "Password updated. You can now sign in with your new password.",
      );
      setIsSuccess(true);
      window.setTimeout(() => {
        window.location.href = "/signin";
      }, 2500);
    } catch (err) {
      setAuthMessage(formatAuthError(err));
      setIsSuccess(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-page-shell">
        <div className="auth-modal auth-page-modal">
          <div className="auth-head">
            <div>
              <div className="auth-title">Reset your password</div>
              <div className="auth-subtitle">
                Enter a new password to finish recovering your account.
              </div>
            </div>
            <a className="auth-page-back" href="/signin">
              Back
            </a>
          </div>

          <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
            <label className="auth-label" htmlFor="reset-password">
              New password
            </label>
            <input
              id="reset-password"
              className="auth-input"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              disabled={busy || !sessionReady}
            />

            <label className="auth-label" htmlFor="reset-confirm-password">
              Confirm password
            </label>
            <input
              id="reset-confirm-password"
              className="auth-input"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              disabled={busy || !sessionReady}
            />

            <button
              className="auth-submit"
              type="submit"
              disabled={busy || !supabaseConfigured || !sessionReady}
            >
              {busy ? "Saving..." : "Update password"}
            </button>
          </form>

          <div className="auth-footer">
            <a className="auth-switch" href="/signin">
              Sign in instead
            </a>
          </div>

          {authMessage && (
            <div
              className={`auth-msg ${isSuccess ? "auth-msg-ok" : "auth-msg-error"}`}
            >
              {authMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
