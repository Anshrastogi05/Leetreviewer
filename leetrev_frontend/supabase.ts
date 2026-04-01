import { createClient, type Session } from "@supabase/supabase-js";

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL as string | undefined
)?.trim();
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
)?.trim();
const supabaseRedirectUrl = (
  import.meta.env.VITE_SUPABASE_REDIRECT_URL as string | undefined
)?.trim();

const fallbackUrl = "http://localhost:54321";
const fallbackAnonKey = "public-anon-key";

const configured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl ?? fallbackUrl,
  supabaseAnonKey ?? fallbackAnonKey,
);

export function isSupabaseConfigured(): boolean {
  return configured;
}

export function getSupabaseAuthRedirectUrl(): string | null {
  if (supabaseRedirectUrl) return supabaseRedirectUrl;
  if (typeof window === "undefined") return null;
  return `${window.location.origin}/`;
}

export function getSupabasePasswordResetUrl(): string | null {
  if (typeof window === "undefined") return null;
  return `${window.location.origin}/reset-password`;
}

function readAuthParam(params: URLSearchParams, key: string): string {
  const value = params.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function getSupabaseAuthErrorMessage(): string {
  if (typeof window === "undefined") return "";

  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(
    window.location.hash.replace(/^#/, ""),
  );

  const message =
    readAuthParam(searchParams, "error_description") ||
    readAuthParam(hashParams, "error_description") ||
    readAuthParam(searchParams, "error") ||
    readAuthParam(hashParams, "error");

  return message.replace(/\+/g, " ").trim();
}

export async function getSupabaseSession(): Promise<Session | null> {
  if (!configured) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  return data.session ?? null;
}
