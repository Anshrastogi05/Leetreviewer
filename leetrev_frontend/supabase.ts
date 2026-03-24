import { createClient, type Session } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const fallbackUrl = "http://localhost:54321";
const fallbackAnonKey = "public-anon-key";

const configured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl ?? fallbackUrl,
  supabaseAnonKey ?? fallbackAnonKey
);

export function isSupabaseConfigured(): boolean {
  return configured;
}

export async function getSupabaseSession(): Promise<Session | null> {
  if (!configured) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  return data.session ?? null;
}
