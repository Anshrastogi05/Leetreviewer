"use strict";

const { createClient } = require("@supabase/supabase-js");
const config = require("./index");
const User   = require("./User");

// ── Supabase admin client (server-side only) ──────────────────
const supabase = createClient(
  config.supabaseUrl,
  config.supabaseServiceRoleKey
);

/**
 * Express middleware — requires a valid Supabase Bearer token.
 * On success, attaches req.user (MongoDB doc) and req.supabaseUser.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header." });
  }

  const token = authHeader.slice(7);

  try {
    // Verify JWT with Supabase
    const { data: { user: supabaseUser }, error } = await supabase.auth.getUser(token);
    if (error || !supabaseUser) {
      return res.status(401).json({ error: "Invalid or expired token." });
    }

    // Find or create the corresponding MongoDB user
    let dbUser = await User.findOne({ supabaseId: supabaseUser.id });
    if (!dbUser) {
      dbUser = await User.create({
        supabaseId: supabaseUser.id,
        email:      supabaseUser.email,
        name:       supabaseUser.user_metadata?.full_name
                    ?? supabaseUser.user_metadata?.name
                    ?? "",
        avatarUrl:  supabaseUser.user_metadata?.avatar_url ?? "",
      });
    }

    // Reset daily usage counter if the date has changed
    await dbUser.resetDailyUsageIfNeeded();

    req.user        = dbUser;
    req.supabaseUser = supabaseUser;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    return res.status(500).json({ error: "Authentication failed." });
  }
}

module.exports = { requireAuth, supabase };
