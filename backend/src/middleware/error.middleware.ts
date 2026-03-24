import type { NextFunction, Request, Response } from "express";

export function errorHandler(
  err: Error & { status?: number; statusCode?: number },
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.status ?? err.statusCode ?? 500;
  const message = String(err.message ?? "Internal server error.");

  if (process.env.NODE_ENV !== "production") {
    console.error(`[${req.method} ${req.path}]`, err);
  }

  if (
    status === 401 &&
    /api key|authentication|incorrect api key|unauthorized|openai|groq/i.test(
      message
    )
  ) {
    res.status(401).json({
      error:
        "Invalid LLM API key. Update GROQ_API_KEY (or OPENAI_API_KEY) in backend .env.local and restart backend.",
    });
    return;
  }

  if (status === 429 && /openai|groq|rate limit/i.test(message)) {
    res.status(429).json({
      error: "LLM rate limit reached. Try again shortly.",
    });
    return;
  }

  res.status(status).json({ error: message });
}

