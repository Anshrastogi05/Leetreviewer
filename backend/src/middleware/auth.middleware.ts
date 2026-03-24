import { createClient } from "@supabase/supabase-js";
import type { NextFunction, Response } from "express";
import config from "../config";
import User from "../models/user.model";
import type { AuthenticatedRequest } from "../types";
import { logError } from "../utils/logger";

export const supabase = createClient(
  config.supabaseUrl || "",
  config.supabaseServiceRoleKey || ""
);

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid Authorization header." });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const {
      data: { user: supabaseUser },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !supabaseUser) {
      res.status(401).json({ error: "Invalid or expired token." });
      return;
    }

    let dbUser = await User.findOne({ supabaseId: supabaseUser.id });

    if (!dbUser) {
      dbUser = await User.create({
        supabaseId: supabaseUser.id,
        email: supabaseUser.email,
        name:
          supabaseUser.user_metadata?.full_name ||
          supabaseUser.user_metadata?.name ||
          "",
        avatarUrl: supabaseUser.user_metadata?.avatar_url || "",
      });
    }

    await dbUser.resetDailyUsageIfNeeded();
    req.user = dbUser;
    req.supabaseUser = supabaseUser;
    next();
  } catch (error) {
    logError("Auth middleware error.", error);
    res.status(500).json({ error: "Authentication failed." });
  }
}

