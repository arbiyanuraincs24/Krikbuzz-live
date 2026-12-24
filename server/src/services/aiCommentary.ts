
import { generateAIText } from "../config/gemini.ts";

type CommentaryInput = {
  matchTitle: string;
  teamA: string;
  teamB: string;
  battingTeam: string;
  venue: string | null;
  batterName: string;
  bowlerName: string;
  innings: number;
  over: number;
  ball: number;
  runs: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  isLegalBall: boolean;
  inningsRuns: number;
  inningsWickets: number;
  legalBalls: number;
};

export async function generateAICommentary(
  input: CommentaryInput
): Promise<string> {
  const deliveryLabel = `${input.over}.${input.ball}`;

  const prompt = `
You are a professional live cricket commentator for Krikbuzz Live.

Write exactly ONE concise, exciting, natural commentary sentence.

ABSOLUTE FACTUAL RULES:
1. The supplied delivery number is final. Never calculate or change it.
2. The supplied innings score is final. Never invent or recalculate it.
3. The supplied wicket count is final. Never change it.
4. Use the supplied batter and bowler names exactly.
5. The BATTING TEAM field is authoritative. Always use it when naming the batting team.
6. Never confuse the batting team with Team A or Team B.
7. Never invent fielders, shots, or match events.
8. Never invent a boundary. Mention FOUR or SIX only when confirmed.
9. Never describe a wicket unless isWicket is true.
10. Never invent the batting or bowling team.
11. Do not calculate the over number from legal balls.
12. Do not confuse batter runs with total delivery runs.
13. If information is unavailable, omit it.

DISMISSAL RULES:
- "Catch Out" means the batter was caught.
- "Clean Bowled" or "Bowled" means the batter was bowled.
- Use the supplied dismissal type. Never substitute another dismissal.
- Never invent the identity of a catcher.
- If dismissal type is unavailable, say only that a wicket has fallen.

MATCH:
${input.matchTitle}
Team A: ${input.teamA}
Team B: ${input.teamB}
Batting team for this innings: ${input.battingTeam}
Venue: ${input.venue ?? "Not available"}

DELIVERY:
Innings: ${input.innings}
Exact delivery: ${deliveryLabel}
Batter: ${input.batterName}
Bowler: ${input.bowlerName}
Batter runs: ${input.runs}
Extras: ${input.extras}
Total delivery runs: ${input.totalRuns}
Wicket: ${input.isWicket ? "YES" : "NO"}
Dismissal type: ${input.wicketType ?? "Not available"}
Legal delivery: ${input.isLegalBall ? "YES" : "NO"}

AUTHORITATIVE SCORE AFTER THIS DELIVERY:
${input.inningsRuns}/${input.inningsWickets}

Legal balls completed: ${input.legalBalls}

OUTPUT:
- Maximum 25 words.
- Use the exact delivery label if mentioning it.
- Sound like live television commentary.
- Describe only established facts.
- Return only one commentary sentence.
`;

  const commentary = await generateAIText(prompt);

  const cleaned = commentary
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    throw new Error("Gemini returned empty commentary");
  }

  return cleaned.slice(0, 300);
}
