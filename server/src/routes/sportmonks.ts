
import { Router } from "express";
import { prisma } from "../config/prisma.ts";
import { generateAICommentary } from "../services/aiCommentary.ts";
import { broadcastCommentary } from "../websocket/hub.ts";
const router = Router();
// Background Gemini commentary queue.
// Requests are spaced out to respect Gemini Free Tier limits.
let geminiQueue: Promise<void> = Promise.resolve();
let lastGeminiRequestAt = 0;

const queuedCommentary = new Set<string>();

function queueGeminiCommentary(
  deliveryId: string,
  commentaryInput: Parameters<typeof generateAICommentary>[0]
) {
  if (queuedCommentary.has(deliveryId)) {
    return;
  }

  queuedCommentary.add(deliveryId);

  geminiQueue = geminiQueue
    .then(async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const elapsed = Date.now() - lastGeminiRequestAt;
          const waitMs = Math.max(0, 15_000 - elapsed);

          if (waitMs > 0) {
            await new Promise((resolve) =>
              setTimeout(resolve, waitMs)
            );
          }

          lastGeminiRequestAt = Date.now();

          const commentary =
            await generateAICommentary(commentaryInput);

          const updatedDelivery = await prisma.delivery.update({
  where: { id: deliveryId },
  data: { commentary },
});

broadcastCommentary(
  updatedDelivery.matchId,
  updatedDelivery.seq,
  commentary
);

          console.log(
            `AI commentary generated for delivery ${deliveryId}.`
          );

          return;
        } catch (error) {
          console.error(
            `Gemini attempt ${attempt}/3 failed for delivery ${deliveryId}:`,
            error instanceof Error ? error.message : error
          );

          if (attempt < 3) {
            await new Promise((resolve) =>
              setTimeout(resolve, attempt * 30_000)
            );
          }
        }
      }
    })
    .finally(() => {
      queuedCommentary.delete(deliveryId);
    });
}
const SPORTMONKS_BASE_URL = "https://cricket.sportmonks.com/api/v2.0";

const LIST_INCLUDE =
  "localteam,visitorteam,league,venue,runs";

const DETAIL_INCLUDE =
  "localteam,visitorteam,league,venue,runs,batting,bowling,lineup,balls,balls.batsman,balls.bowler,balls.score";

const getToken = () => process.env.SPORTMONKS_API_TOKEN;
// Cache Sportmonks country names to avoid repeated API requests.
const countryNameCache = new Map<number, string>();

async function getSportmonksCountryName(
  countryId: number | null | undefined
): Promise<string | null> {
  if (countryId == null || !Number.isFinite(Number(countryId))) {
    return null;
  }

  const id = Number(countryId);

  const cached = countryNameCache.get(id);
  if (cached) {
    return cached;
  }

  const token = getToken();
  if (!token) {
    return null;
  }

  try {
    const url = new URL(
      `${SPORTMONKS_BASE_URL}/countries/${id}`
    );

    url.searchParams.set("api_token", token);

    const response = await fetch(url.toString());

    if (!response.ok) {
      console.error(
        `Sportmonks country lookup failed for ID ${id}:`,
        response.status
      );
      return null;
    }

    const result: any = await response.json();
    const countryName = result?.data?.name;

    if (
      typeof countryName === "string" &&
      countryName.trim()
    ) {
      countryNameCache.set(id, countryName.trim());
      return countryName.trim();
    }

    return null;
  } catch (error) {
    console.error(
      `Sportmonks country lookup error for ID ${id}:`,
      error instanceof Error ? error.message : error
    );
    return null;
  }
}

// Refresh only a player's country from Sportmonks.
router.post("/players/:playerId/refresh-country", async (req, res) => {
  try {
    const playerId = String(req.params.playerId);

    const player = await prisma.player.findUnique({
      where: { id: playerId },
      select: {
        id: true,
        name: true,
        externalId: true,
      },
    });

    if (!player) {
      res.status(404).json({
        success: false,
        message: "Player not found.",
      });
      return;
    }

    if (!player.externalId) {
      res.status(400).json({
        success: false,
        message: "Player has no Sportmonks external ID.",
      });
      return;
    }

    const token = getToken();

    if (!token) {
      res.status(500).json({
        success: false,
        message: "Sportmonks API token is not configured.",
      });
      return;
    }

    const url = new URL(
      `${SPORTMONKS_BASE_URL}/players/${encodeURIComponent(player.externalId)}`
    );

    url.searchParams.set("api_token", token);

    const response = await fetch(url.toString());
    const result: any = await response.json();

    if (!response.ok) {
      res.status(response.status).json({
        success: false,
        message: "Sportmonks player lookup failed.",
      });
      return;
    }

    const countryId = result?.data?.country_id;
    const countryName = await getSportmonksCountryName(countryId);

    if (!countryName) {
      res.status(404).json({
        success: false,
        message: "Country information is unavailable from Sportmonks.",
        countryId: countryId ?? null,
      });
      return;
    }

    const updatedPlayer = await prisma.player.update({
      where: { id: player.id },
      data: { country: countryName },
      select: {
        id: true,
        name: true,
        country: true,
        teamName: true,
      },
    });

    res.json({
      success: true,
      message: "Player country refreshed successfully.",
      data: updatedPlayer,
    });
  } catch (error) {
    console.error("Player country refresh error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to refresh player country.",
    });
  }
});

const getDateString = (date: Date) =>
  date.toISOString().slice(0, 10);

const buildDateRange = () => {
  const today = new Date();

  const from = new Date(today);
  from.setUTCDate(from.getUTCDate() - 7);

  const to = new Date(today);
  to.setUTCDate(to.getUTCDate() + 14);

  return `${getDateString(from)},${getDateString(to)}`;
};

const getMatchStatus = (
  fixture: any
): "UPCOMING" | "LIVE" | "COMPLETED" => {
  const status = String(fixture.status || "")
    .trim()
    .toLowerCase();

  if (
    [
      "finished",
      "completed",
      "ft",
      "abandoned",
      "cancelled",
      "canceled",
    ].includes(status) ||
    fixture.winner_team_id
  ) {
    return "COMPLETED";
  }

  if (
    [
      "ns",
      "not started",
      "scheduled",
      "upcoming",
      "tbd",
      "postponed",
    ].includes(status)
  ) {
    return "UPCOMING";
  }

  if (
    fixture.live === true ||
    status.includes("innings") ||
    [
      "live",
      "innings break",
      "lunch",
      "tea",
      "stumps",
    ].includes(status)
  ) {
    return "LIVE";
  }

  return "UPCOMING";
};

const getValidStartTime = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const toRuns = (value: unknown): number => {
  const number = Number(value ?? 0);

  return Number.isFinite(number) && number > 0
    ? Math.floor(number)
    : 0;
};

// Register a Sportmonks fixture in Neon.
async function registerSportmonksMatch(fixture: any) {
  const externalId = String(fixture.id);

  const localTeam = fixture.localteam || {};
  const visitorTeam = fixture.visitorteam || {};

  const teamA = localTeam.name || "Team A";
  const teamB = visitorTeam.name || "Team B";

  const title =
    fixture.league?.name ||
    fixture.round ||
    "Cricket Match";

  const venue = fixture.venue?.name || null;
  const status = getMatchStatus(fixture);
  const startTime = getValidStartTime(fixture.starting_at);

  return prisma.match.upsert({
    where: {
      externalId,
    },
    create: {
      id: `sportmonks-${externalId}`,
      externalId,
      title,
      teamA,
      teamB,
      venue,
      status,
      startTime,
    },
    update: {
      title,
      teamA,
      teamB,
      venue,
      status,
      startTime,
    },
  });
};


// Sync real Sportmonks player profiles and match squads into Neon.
async function syncSportmonksSquad(matchId: string, fixture: any) {
  const lineup = Array.isArray(fixture.lineup)
    ? fixture.lineup
    : [];

  if (lineup.length === 0) {
    console.log(
      `No lineup available yet for Sportmonks fixture ${fixture.id}`
    );
    return;
  }

  const teamNames = new Map<number, string>();

  if (fixture.localteam?.id != null) {
    teamNames.set(
      Number(fixture.localteam.id),
      fixture.localteam.name || "Team A"
    );
  }

  if (fixture.visitorteam?.id != null) {
    teamNames.set(
      Number(fixture.visitorteam.id),
      fixture.visitorteam.name || "Team B"
    );
  }

  let synced = 0;

  for (const entry of lineup) {
    const externalId =
      entry?.id != null ? String(entry.id) : null;

    const name =
      entry?.fullname ||
      [entry?.firstname, entry?.lastname]
        .filter(Boolean)
        .join(" ")
        .trim();

    const teamId = Number(entry?.lineup?.team_id);
    const teamName = teamNames.get(teamId);

    if (!externalId || !name || !teamName) {
      continue;
    }

    // Resolve the player's actual nationality from Sportmonks.
    const countryName = await getSportmonksCountryName(
      entry?.country_id
    );

    const player = await prisma.player.upsert({
      where: { externalId },
      create: {
        externalId,
        name,
        teamName,
        country: countryName,
        role: entry?.position?.name || "Unknown",
        imageUrl: entry?.image_path || null,
        battingStyle: entry?.battingstyle || null,
        bowlingStyle: entry?.bowlingstyle || null,
      },
      update: {
        name,
        teamName,
        // Preserve an existing country if lookup fails.
        country: countryName ?? undefined,
        role: entry?.position?.name || "Unknown",
        imageUrl: entry?.image_path || null,
        battingStyle: entry?.battingstyle || null,
        bowlingStyle: entry?.bowlingstyle || null,
      },
    });

    await prisma.matchSquad.upsert({
      where: {
        matchId_playerId: {
          matchId,
          playerId: player.id,
        },
      },
      create: {
        matchId,
        playerId: player.id,
        isCaptain: Boolean(entry?.lineup?.captain),
        isWicketkeeper: Boolean(entry?.lineup?.wicketkeeper),
        isSubstitute: Boolean(entry?.lineup?.substitution),
      },
      update: {
        isCaptain: Boolean(entry?.lineup?.captain),
        isWicketkeeper: Boolean(entry?.lineup?.wicketkeeper),
        isSubstitute: Boolean(entry?.lineup?.substitution),
      },
    });

    synced++;
  }

  console.log(
    `Sportmonks squad sync: ${synced} players saved for fixture ${fixture.id}`
  );
}



// Build factual fallback commentary if Gemini is unavailable.
function buildSportmonksFallbackCommentary(providerBall: any, score: any, totalRuns: number, isWicket: boolean, wideRuns: number, noBallRuns: number, byeRuns: number, legByeRuns: number) {
  const batter = providerBall.batsman?.fullname || "The batter";
  const bowler = providerBall.bowler?.fullname || "the bowler";

  if (isWicket) {
    return `${batter} is out (${String(score.name || "Wicket")}) off ${bowler}.`;
  }

  if (Boolean(score.six)) {
    return `${batter} hits a SIX off ${bowler}!`;
  }

  if (Boolean(score.four)) {
    return `${batter} hits a FOUR off ${bowler}!`;
  }

  if (wideRuns > 0) {
    return `Wide ball from ${bowler}. ${totalRuns} extra run(s) added.`;
  }

  if (noBallRuns > 0) {
    return `No-ball from ${bowler}. ${totalRuns} run(s) added.`;
  }

  if (byeRuns > 0 || legByeRuns > 0) {
    return `${totalRuns} extra run(s) taken off ${bowler}.`;
  }

  if (totalRuns === 0) {
    return `${bowler} bowls a dot ball to ${batter}.`;
  }

  return `${batter} takes ${totalRuns} run(s) off ${bowler}.`;
}
function isFallbackCommentary(
  commentary: string | null | undefined,
  currentFallback: string
) {
  if (!commentary) return true;

  if (commentary === currentFallback) return true;

  // Older basic delivery descriptions.
  if (/^[^—]+ to .+ — .+$/.test(commentary)) {
    return true;
  }

  // Older and newer factual fallback formats.
  return (
    commentary.includes(" is out (") ||
    commentary.includes(" hits a SIX off ") ||
    commentary.includes(" hits a FOUR off ") ||
    commentary.startsWith("Wide ball from ") ||
    commentary.startsWith("No-ball from ") ||
    commentary.includes(" extra run(s) taken off ") ||
    commentary.includes(" bowls a dot ball to ") ||
    commentary.includes(" takes ") && commentary.includes(" run(s) off ")
  );
}
// Convert and save actual Sportmonks deliveries in Neon.
// Gemini commentary is generated once per delivery and reused on refresh.
async function syncSportmonksDeliveries(
  matchId: string,
  fixture: any
) {
  const providerBalls = Array.isArray(fixture.balls)
    ? fixture.balls
    : [];

  if (providerBalls.length === 0) {
    return;
  }
  // Resolve Sportmonks player IDs to local Prisma Player IDs.
  const externalPlayerIds: string[] = Array.from(
    new Set<string>(
      providerBalls.flatMap((providerBall: any) =>
        [
          providerBall.batsman?.id,
          providerBall.bowler?.id,
        ]
          .filter((id: unknown): id is string | number =>
            typeof id === "string" || typeof id === "number"
          )
          .map((id: string | number) => String(id))
      )
    )
  );

  const syncedPlayers = await prisma.player.findMany({
    where: {
      externalId: {
        in: externalPlayerIds,
      },
    },
    select: {
      id: true,
      externalId: true,
    },
  });

  const playerIdByExternalId = new Map(
    syncedPlayers.map((player) => [
      player.externalId,
      player.id,
    ])
  );
  // Load existing deliveries so we can preserve AI commentary.
  const existingDeliveries = await prisma.delivery.findMany({
    where: { matchId },
    select: {
      seq: true,
      commentary: true,
    },
  });

  const existingCommentary = new Map(
    existingDeliveries.map((delivery) => [
      delivery.seq,
      delivery.commentary,
    ])
  );

  const matchTitle =
    fixture.league?.name ||
    fixture.round ||
    "Cricket Match";

  const teamA = fixture.localteam?.name || "Team A";
  const teamB = fixture.visitorteam?.name || "Team B";
  const venue = fixture.venue?.name || null;
  const battingTeamByInnings = new Map<number, string>();

for (const batting of fixture.batting || []) {
  const inningsMatch = String(batting.scoreboard || "").match(/S(\d+)/i);
  const innings = inningsMatch ? Number(inningsMatch[1]) : 0;

  const battingTeam =
    Number(batting.team_id) === Number(fixture.localteam?.id)
      ? teamA
      : Number(batting.team_id) === Number(fixture.visitorteam?.id)
        ? teamB
        : null;

  if (innings > 0 && battingTeam) {
    battingTeamByInnings.set(innings, battingTeam);
  }
}

  // Track innings totals as each delivery is processed.
  const inningsTotals = new Map<
    number,
    {
      runs: number;
      wickets: number;
      legalBalls: number;
    }
  >();

  let savedCount = 0;
  let generatedCount = 0;
  let reusedCount = 0;
  let fallbackCount = 0;

  for (let index = 0; index < providerBalls.length; index++) {
    const providerBall = providerBalls[index];
        const batterId =
      providerBall.batsman?.id != null
        ? playerIdByExternalId.get(String(providerBall.batsman.id)) ?? null
        : null;

    const bowlerId =
      providerBall.bowler?.id != null
        ? playerIdByExternalId.get(String(providerBall.bowler.id)) ?? null
        : null;
    const score = providerBall.score || {};
    const inningsMatch = String(
      providerBall.scoreboard || ""
    ).match(/S(\d+)/i);

    const innings = inningsMatch
      ? Number(inningsMatch[1])
      : 0;

    const ballLabel = String(providerBall.ball ?? "");
    const [overPart, ballPart] = ballLabel.split(".");

    const over = Number(overPart);
    const ball = Number(ballPart);

    if (
      !Number.isInteger(innings) ||
      innings < 1 ||
      !Number.isInteger(over) ||
      over < 0 ||
      !Number.isInteger(ball) ||
      ball < 1
    ) {
      continue;
    }

    const runs = toRuns(score.runs);
    const byeRuns = toRuns(score.bye);
    const legByeRuns = toRuns(score.leg_bye);
    const noBallRuns = toRuns(score.noball_runs);

    const wideRuns = toRuns(
      score.wide_runs ?? score.wide
    );

    const extras =
      byeRuns +
      legByeRuns +
      noBallRuns +
      wideRuns;

    const totalRuns = runs + extras;

    const isWicket = Boolean(
      score.is_wicket || score.out
    );

    const isLegalBall = Boolean(score.ball);
    const seq = index + 1;

    const fallbackCommentary =
      buildSportmonksFallbackCommentary(
        providerBall,
        score,
        totalRuns,
        isWicket,
        wideRuns,
        noBallRuns,
        byeRuns,
        legByeRuns
      );

    if (!inningsTotals.has(innings)) {
      inningsTotals.set(innings, {
        runs: 0,
        wickets: 0,
        legalBalls: 0,
      });
    }

    const totals = inningsTotals.get(innings)!;

    totals.runs += totalRuns;
    totals.wickets += isWicket ? 1 : 0;
    totals.legalBalls += isLegalBall ? 1 : 0;

const previousCommentary =
  existingCommentary.get(seq);

// Preserve existing AI commentary.
// Queue generation only for missing or old fallback commentary.
const needsAICommentary = isFallbackCommentary(
  previousCommentary,
  fallbackCommentary
);

let commentary =
  previousCommentary || fallbackCommentary;

let commentaryInput:
  Parameters<typeof generateAICommentary>[0] | null = null;

if (needsAICommentary) {
  commentaryInput = {
    matchTitle,
    teamA,
    teamB,
    battingTeam: battingTeamByInnings.get(innings) || "Unknown batting team",
    venue,
     batterName: providerBall.batsman?.fullname || "Unknown batter",
    bowlerName: providerBall.bowler?.fullname || "Unknown bowler",
    innings,
    over,
    ball,
    runs,
    extras,
    totalRuns,
    isWicket,
    wicketType: isWicket
      ? String(score.name || "Wicket")
      : null,
    isLegalBall,
    inningsRuns: totals.runs,
    inningsWickets: totals.wickets,
    legalBalls: totals.legalBalls,
  };

  fallbackCount++;
} else {
  reusedCount++;
}

    // Save factual provider data and commentary.
    // Upsert prevents deleting and recreating old deliveries.
    const savedDelivery = await prisma.delivery.upsert({
      where: {
        matchId_seq: {
          matchId,
          seq,
        },
      },
      create: {
        matchId,
        batterId,
        bowlerId,
        seq,
        innings,
        over,
        ball,
        runs,
        extras,
        totalRuns,
        byeRuns,
        legByeRuns,
        noBallRuns,
        wideRuns,
        isWicket,
        isFour: Boolean(score.four),
        isSix: Boolean(score.six),
        wicketType: isWicket
          ? String(score.name || "Wicket")
          : null,
        isLegalBall,
        commentary: commentary || fallbackCommentary,
      },
      update: {
         batterId,
        bowlerId,
        innings,
        over,
        ball,
              runs,
        extras,
        totalRuns,
        byeRuns,
        legByeRuns,
        noBallRuns,
        wideRuns,
        isWicket,
        isFour: Boolean(score.four),
        isSix: Boolean(score.six),
        wicketType: isWicket
          ? String(score.name || "Wicket")
          : null,
        isLegalBall,
        commentary: commentary || fallbackCommentary,
      },
    });

    savedCount++;

    // Generate AI commentary in the background.
    if (commentaryInput) {
      queueGeminiCommentary(
        savedDelivery.id,
        commentaryInput
      );

      generatedCount++;
    }
  }

  console.log(
    `Sportmonks sync for ${matchId}: ${savedCount} deliveries saved, ${generatedCount} AI commentaries generated, ${reusedCount} reused, ${fallbackCount} fallbacks.`
  );
}

 // Score predictions for completed Sportmonks overs.
async function settleSportmonksPredictions(matchId: string) {
  const deliveries = await prisma.delivery.findMany({
    where: { matchId },
    orderBy: [
      { innings: "asc" },
      { over: "asc" },
      { seq: "asc" },
    ],
  });

  const overGroups = new Map<
    string,
    {
      innings: number;
      over: number;
      runs: number;
      fours: number;
      sixes: number;
      wickets: number;
      legalBalls: number;
    }
  >();

  for (const delivery of deliveries) {
    const key = `${delivery.innings}-${delivery.over}`;

    if (!overGroups.has(key)) {
      overGroups.set(key, {
        innings: delivery.innings,
        over: delivery.over,
        runs: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        legalBalls: 0,
      });
    }

    const group = overGroups.get(key)!;

    group.runs += delivery.totalRuns;
    group.fours += delivery.isFour ? 1 : 0;
    group.sixes += delivery.isSix ? 1 : 0;
    group.wickets += delivery.isWicket ? 1 : 0;
    group.legalBalls += delivery.isLegalBall ? 1 : 0;
  }

  for (const group of overGroups.values()) {
    // Only score an over after six legal deliveries.
    if (group.legalBalls < 6) {
      continue;
    }

    const predictions = await prisma.prediction.findMany({
      where: {
        matchId,
        innings: group.innings,
        over: group.over + 1,
      },
    });

    for (const prediction of predictions) {
      const difference = Math.abs(
        prediction.predictedRuns - group.runs
      );

      const runPoints =
        difference === 0
          ? 10
          : difference === 1
            ? 7
            : difference === 2
              ? 4
              : 0;

      const fourPoints =
        prediction.predictedFours === group.fours ? 5 : 0;

      const sixPoints =
        prediction.predictedSixes === group.sixes ? 5 : 0;

      const wicketPoints =
        prediction.predictedWicket === (group.wickets > 0)
          ? 5
          : 0;

      await prisma.prediction.update({
        where: { id: prediction.id },
        data: {
          points:
            runPoints +
            fourPoints +
            sixPoints +
            wicketPoints,
        },
      });
    }
  }
}
// Fetch all available fixture pages within a safe limit.
const fetchAllFixturePages = async (
  token: string,
  dateRange: string
) => {
  const allFixtures: any[] = [];
  const maxPages = 20;

  for (let page = 1; page <= maxPages; page++) {
    const url = new URL(`${SPORTMONKS_BASE_URL}/fixtures`);

    url.searchParams.set("api_token", token);
    url.searchParams.set("include", LIST_INCLUDE);
    url.searchParams.set("filter[starts_between]", dateRange);
    url.searchParams.set("page", String(page));
    url.searchParams.set("per_page", "50");

    const response = await fetch(url.toString());
    const result: any = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Sportmonks fixtures request failed."
      );
    }

    const fixtures = Array.isArray(result.data)
      ? result.data
      : [];

    allFixtures.push(...fixtures);

    const pagination = result.meta?.pagination;

    if (pagination) {
      const currentPage = Number(
        pagination.current_page || page
      );

      const totalPages = Number(
        pagination.total_pages || currentPage
      );

      if (currentPage >= totalPages) break;
    } else if (fixtures.length < 50) {
      break;
    }
  }

  return allFixtures;
};

// Get live matches and fixtures within the date range.
router.get("/matches", async (_req, res) => {
  const token = getToken();

  if (!token) {
    return res.status(500).json({
      success: false,
      message: "Sportmonks API token is not configured.",
    });
  }

  try {
    const livescoresUrl = new URL(
      `${SPORTMONKS_BASE_URL}/livescores`
    );

    livescoresUrl.searchParams.set("api_token", token);
    livescoresUrl.searchParams.set("include", LIST_INCLUDE);

    const dateRange = buildDateRange();

    const [liveResponse, fixtureResults] = await Promise.allSettled([
      fetch(livescoresUrl.toString()).then(async (response) => {
        const result: any = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Sportmonks livescores request failed."
          );
        }

        return Array.isArray(result.data) ? result.data : [];
      }),

      fetchAllFixturePages(token, dateRange),
    ]);

    const liveMatches =
      liveResponse.status === "fulfilled"
        ? liveResponse.value
        : [];

    const scheduledMatches =
      fixtureResults.status === "fulfilled"
        ? fixtureResults.value
        : [];

    if (
      liveResponse.status === "rejected" &&
      fixtureResults.status === "rejected"
    ) {
      throw new Error("Both Sportmonks match requests failed.");
    }

    const fixtureMap = new Map<string, any>();

    scheduledMatches.forEach((fixture: any) => {
      fixtureMap.set(String(fixture.id), fixture);
    });

    liveMatches.forEach((fixture: any) => {
      fixtureMap.set(String(fixture.id), fixture);
    });

    const matches = Array.from(fixtureMap.values()).sort(
      (a, b) =>
        new Date(a.starting_at || 0).getTime() -
        new Date(b.starting_at || 0).getTime()
    );

    return res.json({
      success: true,
      provider: "Sportmonks",
      dateRange,
      count: matches.length,
      liveCount: liveMatches.length,
      fixtureCount: scheduledMatches.length,
      warning:
        fixtureResults.status === "rejected"
          ? "Fixture schedule could not be loaded."
          : liveResponse.status === "rejected"
            ? "Live scores could not be loaded."
            : null,
      data: matches,
    });
  } catch (error) {
    console.error("Sportmonks matches error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch Sportmonks matches.",
      error:
        error instanceof Error
          ? error.message
          : "Unknown error",
    });
  }
});

// Fetch full details and actual deliveries for one fixture.
router.get("/fixtures/:id", async (req, res) => {
  const token = getToken();

  if (!token) {
    return res.status(500).json({
      success: false,
      message: "Sportmonks API token is not configured.",
    });
  }

  try {
    const url = new URL(
      `${SPORTMONKS_BASE_URL}/fixtures/${encodeURIComponent(
        req.params.id
      )}`
    );

    url.searchParams.set("api_token", token);
    url.searchParams.set("include", DETAIL_INCLUDE);

    const response = await fetch(url.toString());
    const result: any = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: "Sportmonks fixture request failed.",
        error: result,
      });
    }

    const fixture = result.data ?? null;

    if (!fixture || fixture.id === undefined || fixture.id === null) {
      return res.status(404).json({
        success: false,
        message: "Sportmonks fixture was not found.",
      });
    }

    // Register the match, then persist its actual deliveries.
const match = await registerSportmonksMatch(fixture);
await syncSportmonksSquad(match.id, fixture);
await syncSportmonksDeliveries(match.id, fixture);

await settleSportmonksPredictions(match.id);
    return res.json({
      success: true,
      provider: "Sportmonks",
      data: fixture,
    });
  } catch (error) {
    console.error("Sportmonks fixture error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch or register Sportmonks fixture.",
      error:
        error instanceof Error
          ? error.message
          : "Unknown error",
    });
  }
});
// Fetch a player's real career statistics from Sportmonks.

// Fetch a player's real career statistics with season and league details.
router.get("/players/:id/career", async (req, res) => {
  const token = getToken();

  if (!token) {
    return res.status(500).json({
      success: false,
      message: "Sportmonks API token is not configured.",
    });
  }

  const playerId = String(req.params.id || "").trim();

  if (!playerId || !/^\d+$/.test(playerId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid Sportmonks player ID.",
    });
  }

  try {
    // First, fetch the player's career records.
    const playerUrl = new URL(
      `${SPORTMONKS_BASE_URL}/players/${playerId}`
    );

    playerUrl.searchParams.set("api_token", token);
    playerUrl.searchParams.set("include", "career");

    const playerResponse = await fetch(playerUrl.toString());
    const playerResult: any = await playerResponse.json();

    if (!playerResponse.ok) {
      return res.status(playerResponse.status).json({
        success: false,
        message: "Sportmonks player career request failed.",
        error: playerResult,
      });
    }

    const player = playerResult.data;

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found.",
      });
    }

    const career = Array.isArray(player.career)
      ? player.career
      : [];

    // Collect unique season IDs so each season is fetched only once.
    const seasonIds = [
      ...new Set(
        career
          .map((record: any) => record.season_id)
          .filter((id: any) => id !== null && id !== undefined)
          .map((id: any) => String(id))
      ),
    ];

    // Fetch season and league information from Sportmonks.
    const seasonResults = await Promise.all(
      seasonIds.map(async (seasonId) => {
        try {
          const seasonUrl = new URL(
            `${SPORTMONKS_BASE_URL}/seasons/${seasonId}`
          );

          seasonUrl.searchParams.set("api_token", token);
          seasonUrl.searchParams.set("include", "league");

          const response = await fetch(seasonUrl.toString());

          if (!response.ok) {
            console.error(
              `Unable to fetch Sportmonks season ${seasonId}:`,
              response.status
            );
            return [seasonId, null];
          }

          const result: any = await response.json();
          const season = result.data;
          

          if (!season) {
            return [seasonId, null];
          }

          return [
            seasonId,
            {
              id: season.id,
              name: season.name ?? null,
              code: season.code ?? null,
              year: season.year ?? null,
              leagueId:
                season.league_id ??
                season.league?.id ??
                null,
              leagueName: season.league?.name ?? null,
              leagueCode: season.league?.code ?? null,
              leagueType: season.league?.type ?? null,
              country: season.league?.country?.name ?? null,
            },
          ];
        } catch (error) {
          console.error(
            `Sportmonks season lookup failed for ${seasonId}:`,
            error
          );
          return [seasonId, null];
        }
      })
    );

    const seasonMap = new Map<string, any>(
  seasonResults as [string, any][]
);

    // Attach real competition information to every career record.
    const enrichedCareer = career.map((record: any) => ({
      ...record,
      season:
        seasonMap.get(String(record.season_id)) ?? null,
    }));

    return res.json({
      success: true,
      provider: "Sportmonks",
      data: {
        ...player,
        career: enrichedCareer,
      },
    });
  } catch (error) {
    console.error("Sportmonks player career error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch player career statistics.",
      error:
        error instanceof Error
          ? error.message
          : "Unknown error",
    });
  }
});

export default router;
