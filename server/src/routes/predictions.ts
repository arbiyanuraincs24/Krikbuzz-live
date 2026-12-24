
import express from "express";
import { prisma } from "../config/prisma.ts";
import { authenticate } from "../middleware/auth.ts";

const router = express.Router();

const MAX_OVERS = 20;
const MAX_WICKETS = 10;

// GET /api/predictions/leaderboard
// Overall leaderboard across all matches.
// IMPORTANT: Keep this route before /:matchId.
router.get("/leaderboard", authenticate, async (_req, res) => {
  try {
    const leaderboard = await prisma.prediction.groupBy({
      by: ["userId"],
      _sum: {
        points: true,
      },
      orderBy: {
        _sum: {
          points: "desc",
        },
      },
    });

    const userIds = leaderboard.map((entry) => entry.userId);

    const users = await prisma.user.findMany({
      where: {
        id: { in: userIds },
        role: "FAN",
      },
      select: {
        id: true,
        name: true,
      },
    });

    const userMap = new Map(
      users.map((user) => [user.id, user.name])
    );

    const fanLeaderboard = leaderboard
      .filter((entry) => userMap.has(entry.userId))
      .map((entry, index) => ({
        rank: index + 1,
        userId: entry.userId,
        name: userMap.get(entry.userId) ?? "Unknown",
        points: entry._sum.points ?? 0,
      }));

    res.json({
      leaderboard: fanLeaderboard,
    });
  } catch (error) {
    console.error("Overall leaderboard error:", error);
    res.status(500).json({
      error: "Unable to fetch overall leaderboard",
    });
  }
});

// GET /api/predictions/:matchId
router.get("/:matchId", authenticate, async (req, res) => {
  try {
    const matchId = String(req.params.matchId);
    const userId = req.authUser!.id;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true, status: true },
    });

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const [predictions, deliveries] = await Promise.all([
      prisma.prediction.findMany({
        where: { matchId, userId },
        orderBy: [{ innings: "asc" }, { over: "asc" }],
      }),

      prisma.delivery.findMany({
        where: { matchId },
        select: {
          innings: true,
          over: true,
          isLegalBall: true,
          isWicket: true,
        },
        orderBy: { seq: "asc" },
      }),
    ]);

    const firstInningsDeliveries = deliveries.filter(
      (delivery) => delivery.innings === 1
    );

    const firstInningsLegalBalls = firstInningsDeliveries.filter(
      (delivery) => delivery.isLegalBall
    ).length;

    const firstInningsWickets = firstInningsDeliveries.filter(
      (delivery) => delivery.isWicket
    ).length;

    const firstInningsComplete =
      firstInningsLegalBalls >= MAX_OVERS * 6 ||
      firstInningsWickets >= MAX_WICKETS;

    const currentInnings = firstInningsComplete ? 2 : 1;

    const currentDeliveries = deliveries.filter(
      (delivery) => delivery.innings === currentInnings
    );

    const legalBalls = currentDeliveries.filter(
      (delivery) => delivery.isLegalBall
    ).length;

    const wickets = currentDeliveries.filter(
      (delivery) => delivery.isWicket
    ).length;

    const inningsComplete =
      legalBalls >= MAX_OVERS * 6 ||
      wickets >= MAX_WICKETS;

    const upcomingOver = Math.floor(legalBalls / 6) + 1;

    const overAlreadyStarted = currentDeliveries.some(
      (delivery) => delivery.over === upcomingOver - 1
    );

    res.json({
      predictions,
      currentInnings,
      upcomingOver,
      canPredict:
        match.status === "LIVE" &&
        !inningsComplete &&
        !overAlreadyStarted,
    });
  } catch (error) {
    console.error("Get predictions error:", error);
    res.status(500).json({
      error: "Unable to fetch predictions",
    });
  }
});

// POST /api/predictions/:matchId
router.post("/:matchId", authenticate, async (req, res) => {
  try {
    const matchId = String(req.params.matchId);
    const userId = req.authUser!.id;

    if (req.authUser!.role !== "FAN") {
      res.status(403).json({
        error: "Only fan accounts can submit predictions",
      });
      return;
    }

    const {
      innings,
      over,
      predictedRuns,
      predictedFours,
      predictedSixes,
      predictedWicket,
    } = req.body ?? {};

    if (
      !Number.isInteger(innings) ||
      ![1, 2].includes(innings) ||
      !Number.isInteger(over) ||
      over < 1 ||
      over > MAX_OVERS ||
      !Number.isInteger(predictedRuns) ||
      predictedRuns < 0 ||
      predictedRuns > 100 ||
      !Number.isInteger(predictedFours) ||
      predictedFours < 0 ||
      predictedFours > 6 ||
      !Number.isInteger(predictedSixes) ||
      predictedSixes < 0 ||
      predictedSixes > 6 ||
      typeof predictedWicket !== "boolean"
    ) {
      res.status(400).json({
        error:
          "Valid innings, over, runs, fours, sixes and wicket prediction are required",
      });
      return;
    }

    if (predictedFours + predictedSixes > 6) {
      res.status(400).json({
        error: "Total predicted fours and sixes cannot exceed 6",
      });
      return;
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true, status: true },
    });

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    if (match.status !== "LIVE") {
      res.status(409).json({
        error: "Predictions are available only for live matches",
      });
      return;
    }

    const deliveries = await prisma.delivery.findMany({
      where: { matchId },
      select: {
        innings: true,
        over: true,
        isLegalBall: true,
        isWicket: true,
      },
      orderBy: { seq: "asc" },
    });

    const firstInningsDeliveries = deliveries.filter(
      (delivery) => delivery.innings === 1
    );

    const firstInningsLegalBalls =
      firstInningsDeliveries.filter(
        (delivery) => delivery.isLegalBall
      ).length;

    const firstInningsWickets =
      firstInningsDeliveries.filter(
        (delivery) => delivery.isWicket
      ).length;

    const firstInningsComplete =
      firstInningsLegalBalls >= MAX_OVERS * 6 ||
      firstInningsWickets >= MAX_WICKETS;

    const currentInnings = firstInningsComplete ? 2 : 1;

    if (innings !== currentInnings) {
      res.status(409).json({
        error: "Predictions are only allowed for the current innings",
      });
      return;
    }

    const currentDeliveries = deliveries.filter(
      (delivery) => delivery.innings === currentInnings
    );

    const legalBalls = currentDeliveries.filter(
      (delivery) => delivery.isLegalBall
    ).length;

    const wickets = currentDeliveries.filter(
      (delivery) => delivery.isWicket
    ).length;

    if (
      legalBalls >= MAX_OVERS * 6 ||
      wickets >= MAX_WICKETS
    ) {
      res.status(409).json({
        error: "This innings has already finished",
      });
      return;
    }

    // Prediction.over is one-based (1 to 20).
    // Delivery.over is zero-based (0 to 19).
    const upcomingOver = Math.floor(legalBalls / 6) + 1;

    if (over !== upcomingOver) {
      res.status(409).json({
        error: "You can only predict the upcoming over",
        upcomingInnings: currentInnings,
        upcomingOver,
      });
      return;
    }

    // Lock prediction as soon as the first delivery starts.
    const overAlreadyStarted = currentDeliveries.some(
      (delivery) => delivery.over === upcomingOver - 1
    );

    if (overAlreadyStarted) {
      res.status(409).json({
        error: "Predictions are locked once an over starts",
      });
      return;
    }

    const prediction = await prisma.prediction.create({
      data: {
        userId,
        matchId,
        innings: currentInnings,
        over: upcomingOver,
        predictedRuns,
        predictedFours,
        predictedSixes,
        predictedWicket,
      },
    });

    res.status(201).json({
      message: "Prediction submitted successfully",
      prediction,
    });
  } catch (error) {
    console.error("Submit prediction error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error: "You have already predicted this over",
      });
      return;
    }

    res.status(500).json({
      error: "Unable to submit prediction",
    });
  }
});

// GET /api/predictions/:matchId/leaderboard
router.get(
  "/:matchId/leaderboard",
  authenticate,
  async (req, res) => {
    try {
      const matchId = String(req.params.matchId);

      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });

      if (!match) {
        res.status(404).json({ error: "Match not found" });
        return;
      }

      const leaderboard = await prisma.prediction.groupBy({
        by: ["userId"],
        where: { matchId },
        _sum: { points: true },
        orderBy: {
          _sum: { points: "desc" },
        },
      });

      const userIds = leaderboard.map(
        (entry) => entry.userId
      );

      const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      });

      const userMap = new Map(
        users.map((user) => [user.id, user.name])
      );

      res.json({
        leaderboard: leaderboard.map((entry, index) => ({
          rank: index + 1,
          userId: entry.userId,
          name: userMap.get(entry.userId) ?? "Unknown",
          points: entry._sum.points ?? 0,
        })),
      });
    } catch (error) {
      console.error("Leaderboard error:", error);
      res.status(500).json({
        error: "Unable to fetch leaderboard",
      });
    }
  }
);

export default router;
