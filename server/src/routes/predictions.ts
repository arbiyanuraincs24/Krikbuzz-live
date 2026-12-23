
import express from "express";
import { prisma } from "../config/prisma.ts";
import { authenticate } from "../middleware/auth.ts";

const router = express.Router();

const VALID_BUCKETS = [
  "ZERO_TO_FIVE",
  "SIX_TO_TEN",
  "ELEVEN_PLUS",
] as const;

const MAX_OVERS = 20;
const MAX_WICKETS = 10;

// GET /api/predictions/:matchId
router.get("/:matchId", authenticate, async (req, res) => {
  try {
    const matchId = String(req.params.matchId);
    const userId = req.authUser!.id;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const predictions = await prisma.prediction.findMany({
      where: { matchId, userId },
      orderBy: [{ innings: "asc" }, { over: "asc" }],
    });

    res.json({ predictions });
  } catch (error) {
    console.error("Get predictions error:", error);
    res.status(500).json({ error: "Unable to fetch predictions" });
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

    const { innings, over, bucket } = req.body ?? {};

    if (
      !Number.isInteger(innings) ||
      ![1, 2].includes(innings) ||
      !Number.isInteger(over) ||
      over < 0 ||
      over >= MAX_OVERS ||
      !VALID_BUCKETS.includes(bucket)
    ) {
      res.status(400).json({
        error: "Valid innings, over and prediction bucket are required",
        allowedBuckets: VALID_BUCKETS,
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

    // Read the complete match delivery history.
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

    // Determine the current innings from delivery history.
    let currentInnings = 1;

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

    if (firstInningsComplete) {
      currentInnings = 2;
    }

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

    // The upcoming over is calculated from legal balls.
    const upcomingOver = Math.ceil(legalBalls / 6);

    if (over !== upcomingOver) {
      res.status(409).json({
        error: "You can only predict the upcoming over",
        upcomingInnings: currentInnings,
        upcomingOver,
      });
      return;
    }

    // Also ensure no delivery has already started this over.
    const overAlreadyStarted = currentDeliveries.some(
      (delivery) => delivery.over === upcomingOver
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
        bucket,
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
