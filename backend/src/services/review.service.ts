import OpenAI from "openai";
import config from "../config";
import Review from "../models/review.model";
import type { AuthenticatedUserLike, ReviewRequestBody, ReviewResult } from "../types";

const providerLabel = config.llm.provider === "groq" ? "Groq" : "OpenAI";
const providerKeyName =
  config.llm.provider === "groq" ? "GROQ_API_KEY" : "OPENAI_API_KEY";

const clientOptions: ConstructorParameters<typeof OpenAI>[0] = {
  apiKey: config.llm.apiKey,
};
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

function buildUserPrompt({
  problemName,
  problemDifficulty,
  language,
  code,
  problemDescription,
}: ReviewRequestBody): string {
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

function toSafeProviderError(inputError: unknown): Error & { status?: number } {
  const err = inputError as { status?: number; statusCode?: number; message?: string };
  const status = err?.status ?? err?.statusCode;
  const message = String(err?.message ?? "");

  if (
    status === 401 ||
    /incorrect api key|invalid api key|authentication|unauthorized|invalid x-api-key/i.test(
      message
    )
  ) {
    const safeErr = new Error(
      `Invalid ${providerLabel} API key in backend .env.local. Set ${providerKeyName} to a valid key.`
    ) as Error & { status?: number };
    safeErr.status = 401;
    return safeErr;
  }

  if (status === 429 || /rate limit/i.test(message)) {
    const safeErr = new Error(
      `${providerLabel} rate limit reached. Try again shortly.`
    ) as Error & { status?: number };
    safeErr.status = 429;
    return safeErr;
  }

  return inputError instanceof Error
    ? (inputError as Error & { status?: number })
    : new Error(String(inputError ?? "Unknown LLM error."));
}

function shouldRetryWithoutJsonMode(inputError: unknown): boolean {
  const err = inputError as { status?: number; statusCode?: number; message?: string };
  const status = err?.status ?? err?.statusCode;
  const message = String(err?.message ?? "");

  return (
    status === 400 &&
    /response_format|json_object|json mode|unsupported|not support|invalid parameter/i.test(
      message
    )
  );
}

function extractJsonObject(rawText: string): string | null {
  const start = rawText.indexOf("{");
  const end = rawText.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  return rawText.slice(start, end + 1);
}

function parseReviewJson(rawText: string): ReviewResult {
  try {
    return JSON.parse(rawText) as ReviewResult;
  } catch {
    const jsonSlice = extractJsonObject(rawText);
    if (jsonSlice) {
      try {
        return JSON.parse(jsonSlice) as ReviewResult;
      } catch {
        // fall through
      }
    }
    throw new Error(`Model returned non-JSON: ${rawText.slice(0, 300)}`);
  }
}

function buildCompletionRequest(payload: ReviewRequestBody, useJsonMode: boolean): Record<string, unknown> {
  const request: Record<string, unknown> = {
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

export async function getCodeReview(payload: ReviewRequestBody): Promise<{
  review: ReviewResult;
  tokensUsed: number;
}> {
  let completion: OpenAI.Chat.Completions.ChatCompletion;

  try {
    completion = await llmClient.chat.completions.create(
      buildCompletionRequest(
        payload,
        config.llm.useJsonMode
      ) as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming
    );
  } catch (error) {
    if (config.llm.useJsonMode && shouldRetryWithoutJsonMode(error)) {
      try {
        completion = await llmClient.chat.completions.create(
          buildCompletionRequest(
            payload,
            false
          ) as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming
        );
      } catch (retryError) {
        throw toSafeProviderError(retryError);
      }
    } else {
      throw toSafeProviderError(error);
    }
  }

  const rawText = completion.choices[0]?.message?.content ?? "";
  const tokensUsed = completion.usage?.total_tokens ?? 0;
  const review = parseReviewJson(rawText);

  return { review, tokensUsed };
}

export async function createReviewForUser(
  user: AuthenticatedUserLike,
  payload: ReviewRequestBody
): Promise<{
  id: string;
  review: ReviewResult;
  tokensUsed: number;
  usage: {
    reviewsToday: number;
    limit: number | null;
  };
}> {
  const { review, tokensUsed } = await getCodeReview(payload);

  const savedReview = await Review.create({
    userId: user._id,
    supabaseUserId: user.supabaseId,
    problemName: payload.problemName,
    problemDifficulty: payload.problemDifficulty,
    language: payload.language,
    code: payload.code,
    review,
    tokensUsed,
  });

  user.usage.reviewsToday += 1;
  user.usage.totalReviews += 1;
  await user.save();

  const dailyLimit = user.getDailyLimit();

  return {
    id: String(savedReview._id),
    review,
    tokensUsed,
    usage: {
      reviewsToday: user.usage.reviewsToday,
      limit: dailyLimit === Infinity ? null : dailyLimit,
    },
  };
}
