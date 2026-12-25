
import express, { type Request, type Response } from "express";
import { prisma } from "../config/prisma.ts";

const router = express.Router();

// GET /api/players
// Supports search by name, team and role.
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";

    const team =
      typeof req.query.team === "string"
        ? req.query.team.trim()
        : "";

    const role =
      typeof req.query.role === "string"
        ? req.query.role.trim()
        : "";

    const players = await prisma.player.findMany({
      where: {
        AND: [
          ...(search
            ? [{ name: { contains: search, mode: "insensitive" as const } }]
            : []),
          ...(team
            ? [{ teamName: { contains: team, mode: "insensitive" as const } }]
            : []),
          ...(role
            ? [{ role: { contains: role, mode: "insensitive" as const } }]
            : []),
        ],
      },
      orderBy: { name: "asc" },
      take: 100,
    });

    res.status(200).json({
      success: true,
      count: players.length,
      data: players,
    });
  } catch (error) {
    console.error("Fetch players error:", error);
    res.status(500).json({ error: "Unable to fetch players" });
  }
});

// GET /api/players/:id/career-research
// Fetches real Sportmonks career statistics and caches them in Neon.
router.get(
  "/:id/career-research",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const playerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      if (!playerId) {
        res.status(400).json({
          success: false,
          message: "Invalid player ID.",
        });
        return;
      }

      const player = await prisma.player.findUnique({
        where: { id: playerId },
      });

      if (!player) {
        res.status(404).json({
          success: false,
          message: "Player not found.",
        });
        return;
      }

      const refresh = req.query.refresh === "true";

      // Return cached research unless refresh is requested.
      if (player.careerResearch && !refresh) {
        res.status(200).json({
          success: true,
          cached: true,
          provider: "Sportmonks",
          researchedAt: player.careerResearchAt,
          player: {
            id: player.id,
            name: player.name,
            externalId: player.externalId,
          },
          data: player.careerResearch,
        });
        return;
      }

      const token = process.env.SPORTMONKS_API_TOKEN;

      if (!token) {
        res.status(500).json({
          success: false,
          message: "Sportmonks API token is not configured.",
        });
        return;
      }

      if (!player.externalId) {
        res.status(404).json({
          success: false,
          message: "No Sportmonks player ID is linked to this player.",
        });
        return;
      }

      const url = new URL(
        `https://cricket.sportmonks.com/api/v2.0/players/${encodeURIComponent(
          player.externalId
        )}`
      );

      url.searchParams.set("api_token", token);
      url.searchParams.set("include", "career");

      const response = await fetch(url.toString());
      const result: any = await response.json();

      if (!response.ok || !result.data) {
        console.error(
          "Sportmonks career request failed:",
          response.status,
          result
        );

        res.status(response.status || 502).json({
          success: false,
          message: "Unable to fetch Sportmonks career statistics.",
        });
        return;
      }

      const researchedAt = new Date();

      const cacheData = {
        provider: "Sportmonks",
        source: "https://www.sportmonks.com/cricket-api/",
        player: {
          id: result.data.id,
          name: result.data.fullname || player.name,
        },
        career: Array.isArray(result.data.career)
          ? result.data.career
          : [],
      };

      // Save the research in Neon.
      const updatedPlayer = await prisma.player.update({
        where: { id: playerId },
        data: {
          careerResearch: cacheData,
          careerResearchAt: researchedAt,
        },
      });

      res.status(200).json({
        success: true,
        cached: false,
        provider: "Sportmonks",
        researchedAt: updatedPlayer.careerResearchAt,
        player: {
          id: player.id,
          name: player.name,
          externalId: player.externalId,
        },
        data: cacheData,
      });
    } catch (error) {
      console.error("Player career research error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to retrieve player career statistics.",
      });
    }
  }
);

// GET /api/players/:id
// Returns a player profile and their match history.
router.get(
  "/:id",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const playerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      if (!playerId) {
        res.status(400).json({ error: "Invalid player ID" });
        return;
      }

      const player = await prisma.player.findUnique({
        where: { id: playerId },
        include: {
          squads: {
            include: {
              match: {
                select: {
                  id: true,
                  externalId: true,
                  title: true,
                  teamA: true,
                  teamB: true,
                  status: true,
                  startTime: true,
                  venue: true,
                },
              },
            },
            orderBy: {
              match: { startTime: "desc" },
            },
          },
        },
      });

      if (!player) {
        res.status(404).json({ error: "Player not found" });
        return;
      }

      res.status(200).json({
        success: true,
        data: player,
      });
    } catch (error) {
      console.error("Fetch player profile error:", error);
      res.status(500).json({ error: "Unable to fetch player profile" });
    }
  }
);

// GET /api/players/match/:matchId/squad
// Returns the players registered for a particular match.
router.get(
  "/match/:matchId/squad",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const matchId = Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId;

      if (!matchId) {
        res.status(400).json({ error: "Invalid match ID" });
        return;
      }

      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          title: true,
          teamA: true,
          teamB: true,
          status: true,
        },
      });

      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const squads = await prisma.matchSquad.findMany({
        where: { matchId },
        include: { player: true },
        orderBy: [
          { isSubstitute: "asc" },
          { player: { name: "asc" } },
        ],
      });

      res.status(200).json({
        success: true,
        match,
        count: squads.length,
        data: squads,
      });
    } catch (error) {
      console.error("Fetch match squad error:", error);
      res.status(500).json({ error: "Unable to fetch match squad" });
    }
  }
);

export default router;
