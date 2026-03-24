"use strict";

/**
 * Centralized error handler. Must be the LAST app.use() in server.js.
 */
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const status = err.status ?? err.statusCode ?? 500;
  const message = String(err.message ?? "Internal server error.");

  if (process.env.NODE_ENV !== "production") {
    console.error(`[${req.method} ${req.path}]`, err);
  }

  // Never leak provider key fragments back to the browser.
  if (status === 401 && /api key|authentication|incorrect api key|unauthorized|openai|groq/i.test(message)) {
    return res.status(401).json({
      error: "Invalid LLM API key. Update GROQ_API_KEY (or OPENAI_API_KEY) in backend .env.local and restart backend.",
    });
  }

  if (status === 429 && /openai|groq|rate limit/i.test(message)) {
    return res.status(429).json({
      error: "LLM rate limit reached. Try again shortly.",
    });
  }

  return res.status(status).json({ error: message });
}

module.exports = { errorHandler };
