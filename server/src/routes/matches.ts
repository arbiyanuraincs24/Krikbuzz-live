
import express, { type Request, type Response } from "express";
import { prisma } from "../config/prisma.ts";

const router = express.Router();

// GET /api/matches
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { startTime: "desc" },
      include: {
        _count: {
          select: { deliveries: true },
        },
      },
    });

    res.status(200).json(matches);
  } catch (error) {
    console.error("Fetch matches error:", error);
    res.status(500).json({ error: "Unable to fetch matches" });
  }
});

// GET /api/matches/:id/balls?since=0
router.get(
  "/:id/balls",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const matchId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      if (!matchId) {
        res.status(400).json({ error: "Invalid match ID" });
        return;
      }

      const sinceValue = req.query.since ?? "0";

      if (typeof sinceValue !== "string") {
        res.status(400).json({ error: "since must be a number" });
        return;
      }

      const since = Number(sinceValue);

      if (!Number.isInteger(since) || since < 0) {
        res.status(400).json({
          error: "since must be a non-negative integer",
        });
        return;
      }

      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });

      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const deliveries = await prisma.delivery.findMany({
        where: {
          matchId,
          seq: { gt: since },
        },
        orderBy: { seq: "asc" },
      });

      res.status(200).json(deliveries);
    } catch (error) {
      console.error("Fetch balls error:", error);

      res.status(500).json({
        error: "Unable to fetch ball-by-ball data",
      });
    }
  }
);

// GET /api/matches/:id/scoreboard
router.get(
  "/:id/scoreboard",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const matchId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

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
          venue: true,
        },
      });

      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      // Fetch all saved deliveries for this match.
      const deliveries = await prisma.delivery.findMany({
        where: { matchId },
        orderBy: { seq: "asc" },
      });

      // Fetch historical innings summaries as a fallback.
      const savedInnings = await prisma.innings.findMany({
        where: { matchId },
        orderBy: { inningsNumber: "asc" },
      });

      const inningsNumbers = Array.from(
        new Set([
          ...deliveries.map((delivery) => delivery.innings),
          ...savedInnings.map((item) => item.inningsNumber),
        ])
      ).sort((a, b) => a - b);

      const scoreboard = inningsNumbers.map((inningsNumber) => {
        const inningsDeliveries = deliveries.filter(
          (delivery) => delivery.innings === inningsNumber
        );

        const savedSummary = savedInnings.find(
          (item) => item.inningsNumber === inningsNumber
        );

        // Use actual ball-by-ball data whenever available.
        if (inningsDeliveries.length > 0) {
          const runs = inningsDeliveries.reduce(
            (total, delivery) => total + delivery.totalRuns,
            0
          );

          const wickets = inningsDeliveries.filter(
            (delivery) => delivery.isWicket
          ).length;

          const legalBalls = inningsDeliveries.filter(
            (delivery) => delivery.isLegalBall
          ).length;

          const runRate =
            legalBalls > 0
              ? Number((runs / (legalBalls / 6)).toFixed(2))
              : 0;

          return {
            innings: inningsNumber,
            battingTeam:
              savedSummary?.battingTeam ??
              (inningsNumber === 1 ? match.teamA : match.teamB),
            runs,
            wickets,
            legalBalls,
            overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
            runRate,
            source: "deliveries",
          };
        }

        // Historical fallback when ball-by-ball data is unavailable.
        if (savedSummary) {
          return {
            innings: inningsNumber,
            battingTeam: savedSummary.battingTeam,
            runs: savedSummary.runs,
            wickets: savedSummary.wickets,
            legalBalls: savedSummary.legalBalls,
            overs: `${Math.floor(savedSummary.legalBalls / 6)}.${savedSummary.legalBalls % 6}`,
            runRate: savedSummary.runRate,
            source: "historical-summary",
          };
        }

        return null;
      }).filter((item) => item !== null);

      const currentInnings =
        scoreboard.length > 0
          ? scoreboard[scoreboard.length - 1]
          : null;

      res.status(200).json({
        match,
        innings: scoreboard,
        currentInnings,
      });
    } catch (error) {
      console.error("Scoreboard error:", error);

      res.status(500).json({
        error: "Unable to fetch scoreboard",
      });
    }
  }
);

export default router;
