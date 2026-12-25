
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from server/.env");
}

export const gemini = new GoogleGenAI({
  apiKey,
});

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Existing AI text generation.
export async function generateAIText(prompt: string): Promise<string> {
  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
  });

  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  return text;
}

// New AI text generation with Google Search grounding.
export async function generateAITextWithGoogleSearch(
  prompt: string
) {
  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      tools: [
        {
          googleSearch: {},
        },
      ],
    },
  });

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
