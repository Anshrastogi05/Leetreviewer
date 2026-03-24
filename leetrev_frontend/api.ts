import { API_BASE } from "./constants";
import { getSupabaseSession, isSupabaseConfigured } from "./supabase";
import type {
  SubmitReviewPayload,
  SubmitReviewResponse,
  HistoryResponse,
  ApiReviewRecord,
} from "./types";

type ApiError = { error?: string };
const LOCAL_API_FALLBACK = "http://localhost:5000";

function toUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(toUrl(path), init);
  } catch {
    // If VITE_API_BASE is set, trust it and surface the original failure.
    if (API_BASE) {
      throw new Error("Cannot reach API. Check VITE_API_BASE and backend status.");
    }

    // In local dev, retry direct backend URL if proxy is unavailable.
    try {
      return await fetch(`${LOCAL_API_FALLBACK}${path}`, init);
    } catch {
      throw new Error(
        "Cannot reach backend API. Start backend on port 5000 or set VITE_API_BASE."
      );
    }
  }
}

function readErrorMessage(data: unknown, fallback: string): string {
  if (typeof data !== "object" || data === null) return fallback;

  const maybeError = (data as ApiError).error;
  if (typeof maybeError === "string" && maybeError.trim()) return maybeError;

  return fallback;
}

async function readJson<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function authHeaders(jsonBody = false): Promise<HeadersInit> {
  const headers: Record<string, string> = {};
  if (jsonBody) headers["Content-Type"] = "application/json";

  const session = await getSupabaseSession();
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  return headers;
}

function assertSupabaseEnvForProtectedRoutes(): void {
  if (isSupabaseConfigured()) return;

  throw new Error(
    "Supabase is not configured in frontend. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
  );
}

// Health check
export async function checkHealth(): Promise<void> {
  const res = await apiFetch("/api/health");
  if (!res.ok) throw new Error("Server offline");
}

// Submit a code review
export async function submitReview(
  payload: SubmitReviewPayload
): Promise<SubmitReviewResponse> {
  assertSupabaseEnvForProtectedRoutes();

  const headers = await authHeaders(true);
  const res = await apiFetch("/api/reviews", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = await readJson<SubmitReviewResponse | ApiError>(res);
  if (!res.ok) {
    if (res.status === 401 && !("Authorization" in headers)) {
      throw new Error("Please sign in with Supabase first.");
    }
    throw new Error(readErrorMessage(data, "Review failed"));
  }

  if (!data) throw new Error("Empty response from server.");

  return data as SubmitReviewResponse;
}

// Fetch paginated history
export async function fetchHistory(
  limit = 10,
  page = 1
): Promise<HistoryResponse> {
  assertSupabaseEnvForProtectedRoutes();

  const headers = await authHeaders();
  const res = await apiFetch(`/api/reviews/history?limit=${limit}&page=${page}`, {
    headers,
  });

  const data = await readJson<HistoryResponse | ApiError>(res);
  if (!res.ok) {
    if (res.status === 401 && !("Authorization" in headers)) {
      throw new Error("Please sign in with Supabase first.");
    }
    throw new Error(readErrorMessage(data, "Failed to load history"));
  }

  if (!data) throw new Error("Empty response from server.");

  return data as HistoryResponse;
}

// Fetch a single review
export async function fetchReviewById(id: string): Promise<ApiReviewRecord> {
  assertSupabaseEnvForProtectedRoutes();

  const headers = await authHeaders();
  const res = await apiFetch(`/api/reviews/${id}`, { headers });

  const data = await readJson<ApiReviewRecord | ApiError>(res);
  if (!res.ok) {
    if (res.status === 401 && !("Authorization" in headers)) {
      throw new Error("Please sign in with Supabase first.");
    }
    throw new Error(readErrorMessage(data, "Review not found"));
  }

  if (!data) throw new Error("Empty response from server.");

  return data as ApiReviewRecord;
}

// Delete a review
export async function deleteReview(id: string): Promise<{ message: string }> {
  assertSupabaseEnvForProtectedRoutes();

  const headers = await authHeaders();
  const res = await apiFetch(`/api/reviews/${id}`, {
    method: "DELETE",
    headers,
  });

  const data = await readJson<{ message: string } | ApiError>(res);
  if (!res.ok) {
    if (res.status === 401 && !("Authorization" in headers)) {
      throw new Error("Please sign in with Supabase first.");
    }
    throw new Error(readErrorMessage(data, "Failed to delete"));
  }

  if (!data) throw new Error("Empty response from server.");

  return data as { message: string };
}
