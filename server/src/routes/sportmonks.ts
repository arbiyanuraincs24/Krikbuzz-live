
import { Router } from "express";

const router = Router();

const SPORTMONKS_BASE_URL = "https://cricket.sportmonks.com/api/v2.0";

// Lightweight includes for match listings.
const LIST_INCLUDE =
  "localteam,visitorteam,league,venue,runs";

// Full match details, including player names for the scorecard.
const DETAIL_INCLUDE =
  "localteam,visitorteam,league,venue,runs,batting,bowling,lineup,balls,balls.batsman,balls.bowler,balls.score";

const getToken = () => process.env.SPORTMONKS_API_TOKEN;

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

    // Merge both sources and remove duplicate fixture IDs.
    const fixtureMap = new Map<string, any>();

    scheduledMatches.forEach((fixture: any) => {
      fixtureMap.set(String(fixture.id), fixture);
    });

    // Prefer live data when the same fixture exists in both sources.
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

    return res.json({
      success: true,
      provider: "Sportmonks",
      data: result.data ?? null,
    });
  } catch (error) {
    console.error("Sportmonks fixture error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch Sportmonks fixture.",
    });
  }
});

export default router;
