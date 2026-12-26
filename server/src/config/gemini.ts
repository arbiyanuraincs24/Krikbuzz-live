
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const primaryApiKey = process.env.GEMINI_API_KEY;
const backupApiKey = process.env.GEMINI_API_KEY_BACKUP;

if (!primaryApiKey) {
  throw new Error("GEMINI_API_KEY is missing from server/.env");
}

export const gemini = new GoogleGenAI({
  apiKey: primaryApiKey,
});

const backupGemini = backupApiKey
  ? new GoogleGenAI({ apiKey: backupApiKey })
  : null;

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Detect quota and rate-limit errors.
function isQuotaOrRateLimitError(error: unknown): boolean {
  const err = error as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
  };

  const status = err?.status ?? err?.statusCode;
  const details = `${err?.code ?? ""} ${err?.message ?? ""}`.toLowerCase();

  return (
    status === 429 ||
    status === 403 ||
    details.includes("resource_exhausted") ||
    details.includes("quota") ||
    details.includes("rate limit") ||
    details.includes("too many requests")
  );
}

// Try the primary key first, then the backup key if quota is exceeded.
async function generateWithFallback<T>(
  generate: (client: GoogleGenAI) => Promise<T>
): Promise<T> {
  try {
    return await generate(gemini);
  } catch (error) {
    if (!backupGemini || !isQuotaOrRateLimitError(error)) {
      throw error;
    }

    console.warn(
      "Primary Gemini API quota/rate limit reached. Trying backup API key..."
    );

    return await generate(backupGemini);
  }
}

// Existing AI text generation.
export async function generateAIText(prompt: string): Promise<string> {
  const response = await generateWithFallback((client) =>
    client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    })
  );

  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  return text;
}

// AI text generation with Google Search grounding.
export async function generateAITextWithGoogleSearch(
  prompt: string
) {
  const response = await generateWithFallback((client) =>
    client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        tools: [
          {
            googleSearch: {},
          },
        ],
      },
    })
  );

  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini Google Search returned an empty response");
  }

  return {
    text,
    groundingMetadata:
      response.candidates?.[0]?.groundingMetadata ?? null,
  };
}
