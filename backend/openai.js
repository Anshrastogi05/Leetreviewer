"use strict";

const { OpenAI } = require("openai");
const config = require("./index");

const providerLabel = config.llm.provider === "groq" ? "Groq" : "OpenAI";
const providerKeyName = config.llm.provider === "groq" ? "GROQ_API_KEY" : "OPENAI_API_KEY";

const clientOptions = { apiKey: config.llm.apiKey };
if (config.llm.baseUrl) {
  clientOptions.baseURL = config.llm.baseUrl;
}
const llmClient = new OpenAI(clientOptions);

const SYSTEM_PROMPT = `You are an expert LeetCode code reviewer and competitive programming coach with deep knowledge of algorithms, data structures, and time/space complexity analysis.

Your job is to review submitted LeetCode solutions and provide detailed, actionable feedback.

ALWAYS respond with a valid JSON object (no markdown, no explanation outside JSON) in this exact structure:
{
  "overallScore": <number 0-10>,
  "timeComplexity":  "<Big-O notation with explanation>",
  "spaceComplexity": "<Big-O notation with explanation>",
  "summary": "<2-3 sentence overall assessment>",
  "strengths":    ["<strength 1>", "<strength 2>", "<strength 3>"],
  "improvements": ["<improvement 1>", "<improvement 2>", "<improvement 3>"],
  "categories": {
    "correctness":  <0-10>,
    "efficiency":   <0-10>,
    "readability":  <0-10>,
    "edgeCases":    <0-10>
  },
  "optimizedCode":     "<full optimized version of the code>",
  "optimizationNotes": "<explanation of key changes>"
}`;

function buildUserPrompt({ problemName, problemDifficulty, language, code, problemDescription }) {
  return [
    `Problem: ${problemName}`,
    `Difficulty: ${problemDifficulty}`,
    `Language: ${language}`,
    problemDescription ? `Description: ${problemDescription}` : "",
    `\nCode:\n\`\`\`${language}\n${code}\n\`\`\``,
  ]
    .filter(Boolean)
    .join("\n");
}

function toSafeProviderError(err) {
  const status = err?.status ?? err?.statusCode;
  const message = String(err?.message ?? "");

  if (
    status === 401
    || /incorrect api key|invalid api key|authentication|unauthorized|invalid x-api-key/i.test(message)
  ) {
    const safeErr = new Error(
      `Invalid ${providerLabel} API key in backend .env.local. Set ${providerKeyName} to a valid key.`
    );
    safeErr.status = 401;
    return safeErr;
  }

  if (status === 429 || /rate limit/i.test(message)) {
    const safeErr = new Error(`${providerLabel} rate limit reached. Try again shortly.`);
    safeErr.status = 429;
    return safeErr;
  }

  return err instanceof Error ? err : new Error(String(err ?? "Unknown LLM error."));
}

function shouldRetryWithoutJsonMode(err) {
  const status = err?.status ?? err?.statusCode;
  const message = String(err?.message ?? "");
  return (
    status === 400
    && /response_format|json_object|json mode|unsupported|not support|invalid parameter/i.test(message)
  );
}

function extractJsonObject(rawText) {
  const start = rawText.indexOf("{");
  const end = rawText.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return rawText.slice(start, end + 1);
}

function parseReviewJson(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    const jsonSlice = extractJsonObject(rawText);
    if (jsonSlice) {
      try {
        return JSON.parse(jsonSlice);
      } catch {
        // fall through
      }
    }
    throw new Error(`Model returned non-JSON: ${rawText.slice(0, 300)}`);
  }
}

function buildCompletionRequest(payload, useJsonMode) {
  const request = {
    model: config.llm.model,
    temperature: config.llm.temperature,
    max_tokens: config.llm.maxTokens,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(payload) },
    ],
  };

  if (useJsonMode) {
    request.response_format = { type: "json_object" };
  }

  return request;
}

async function getCodeReview(payload) {
  let completion;

  try {
    completion = await llmClient.chat.completions.create(
      buildCompletionRequest(payload, config.llm.useJsonMode)
    );
  } catch (err) {
    if (config.llm.useJsonMode && shouldRetryWithoutJsonMode(err)) {
      try {
        completion = await llmClient.chat.completions.create(
          buildCompletionRequest(payload, false)
        );
      } catch (retryErr) {
        throw toSafeProviderError(retryErr);
      }
    } else {
      throw toSafeProviderError(err);
    }
  }

  const rawText = completion.choices[0].message.content ?? "";
  const tokensUsed = completion.usage?.total_tokens ?? 0;
  const review = parseReviewJson(rawText);

  return { review, tokensUsed };
}

module.exports = { getCodeReview };
