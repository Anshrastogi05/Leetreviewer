import React, { useEffect, useMemo, useRef, useState } from "react";
import { isSupabaseConfigured, supabase } from "./supabase";

type ViewMode = "workspace" | "history";

interface HeaderProps {
  connected: boolean;
  reviewsToday?: number;
  reviewLimit?: number;
  activeView: ViewMode;
  onSwitchView: (view: ViewMode) => void;
}

function makeAvatarCharacter(seed: string): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return letters[Math.abs(hash) % letters.length];
}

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
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

  const profileChar = useMemo(
    () => makeAvatarCharacter(userEmail || "leetreview-user"),
    [userEmail]
  );

  const menuRef = useRef<HTMLDivElement | null>(null);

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
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent): void {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function handleSignOut(): Promise<void> {
    if (!isSignedIn) {
      window.location.href = "/signin";
      return;
    }

    setAuthBusy(true);
    const { error } = await supabase.auth.signOut();
    setAuthBusy(false);

    if (!error) {
      window.location.href = "/signin";
    }
  }

  function handleUpgrade(): void {
    setMenuOpen(false);
    window.alert("Upgrade plans are coming soon.");
  }

  return (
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

        <div className="profile-wrap" ref={menuRef}>
          <button
            className="profile-btn"
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Open profile menu"
          >
            {profileChar}
          </button>

          {menuOpen && (
            <div className="profile-menu">
              <div className="profile-meta">
                {isSignedIn ? userEmail || "Signed in" : "Not signed in"}
              </div>

              <button
                className="profile-menu-item"
                type="button"
                onClick={handleUpgrade}
              >
                Upgrade
              </button>

              <button
                className="profile-menu-item danger"
                type="button"
                disabled={authBusy || !supabaseConfigured}
                onClick={() => {
                  void handleSignOut();
                }}
              >
                {authBusy
                  ? "Signing out..."
                  : isSignedIn
                    ? "Sign Out"
                    : "Go to Sign In"}
              </button>
            </div>
          )}
        </div>

        <div className={`lr-status ${connected ? "online" : "offline"}`}>
          <span className="lr-dot" />
          {connected ? "GPT-4o CONNECTED" : "SERVER OFFLINE"}
        </div>
      </div>
    </header>
  );
}
