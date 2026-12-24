
import { generateAIText } from "../config/gemini.ts";

export type ModerationResult = {
  blocked: boolean;
  reason: string;
};

export async function moderateChatMessage(
  message: string
): Promise<ModerationResult> {
  const prompt = `
You are a moderation system for a live cricket fan chat.

Decide whether the following message should be blocked.

BLOCK messages containing:
- Hate speech or slurs targeting protected groups.
- Direct threats or encouragement of violence.
- Targeted harassment, bullying, or severe personal abuse.
- Explicit sexual content.
- Spam, scams, or malicious links.

ALLOW:
- Normal cricket discussions and criticism.
- Friendly banter and harmless jokes.
- Mild frustration, ordinary disagreement, and non-targeted profanity.
- Criticism of players, teams, umpires, and match decisions.

A message must not be blocked merely because it expresses a negative opinion.

Return ONLY valid JSON in this exact format:
{"blocked": false, "reason": "Allowed"}

If blocked, provide a short reason.

Message:
${JSON.stringify(message)}
`;

  const response = await generateAIText(prompt);

  try {
    const result = JSON.parse(response) as ModerationResult;

    if (
      typeof result.blocked !== "boolean" ||
      typeof result.reason !== "string"
    ) {
      throw new Error("Invalid moderation response");
    }

    return result;
  } catch {
    throw new Error("Gemini returned an invalid moderation response");
  }
}
