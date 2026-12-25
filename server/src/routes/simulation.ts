
import express from "express";
import { prisma } from "../config/prisma.ts";
import {
  authenticate,
  requireAdmin,
} from "../middleware/auth.ts";
import {
  generateDelivery,
  type DeliveryScenario,
} from "../simulator/delivery.ts";
import {
  broadcastBall,
  broadcastCommentary,
} from "../websocket/hub.ts";

import { generateAICommentary } from "../services/aiCommentary.ts";

const router = express.Router();

const VALID_SCENARIOS: DeliveryScenario[] = [
  "random",
  "dot",
  "single",
  "four",
  "six",
  "wide",
  "no-ball",
  "wicket",
];

// POST /api/matches/:id/simulate
// Only administrators can generate deliveries.
router.post(
  "/:id/simulate",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const matchId = req.params.id;

      if (
        typeof matchId !== "string" ||
        !matchId.trim()
      ) {
        res.status(400).json({
          error: "Valid match ID is required",
        });
        return;
      }

      const requestedScenario: unknown = req.body?.scenario;

      if (
        requestedScenario !== undefined &&
        (
          typeof requestedScenario !== "string" ||
          !VALID_SCENARIOS.includes(
            requestedScenario as DeliveryScenario
          )
        )
      ) {
        res.status(400).json({
          error: "Invalid scenario",
          allowedScenarios: VALID_SCENARIOS,
        });
        return;
      }

      const scenario =
        (requestedScenario as DeliveryScenario | undefined) ??
        "random";

      const delivery = await generateDelivery(
        matchId,
        scenario
      ); 
      // M6.1: Generate AI commentary after the delivery is saved.
void (async () => {
  try {
    const [match, inningsDeliveries] = await Promise.all([
      prisma.match.findUnique({
        where: { id: matchId },
        select: {
          title: true,
          teamA: true,
          teamB: true,
          venue: true,
        },
      }),

      prisma.delivery.findMany({
        where: {
          matchId,
          innings: delivery.innings,
        },
        select: {
          totalRuns: true,
          isWicket: true,
          isLegalBall: true,
        },
      }),
    ]);

    if (!match) return;

    const inningsRuns = inningsDeliveries.reduce(
      (total, item) => total + item.totalRuns,
      0
    );

    const inningsWickets = inningsDeliveries.filter(
      (item) => item.isWicket
    ).length;

    const legalBalls = inningsDeliveries.filter(
      (item) => item.isLegalBall
    ).length;

    const aiCommentary = await generateAICommentary({
  matchTitle: match.title,
  teamA: match.teamA,
  teamB: match.teamB,
  battingTeam: delivery.innings === 1 ? match.teamA : match.teamB,
  venue: match.venue,
  batterName: "Unknown batter",
  bowlerName: "Unknown bowler",
  innings: delivery.innings,
  over: delivery.over,
  ball: delivery.ball,
  runs: delivery.runs,
  extras: delivery.extras,
  totalRuns: delivery.totalRuns,
  isWicket: delivery.isWicket,
  wicketType: delivery.wicketType,
  isLegalBall: delivery.isLegalBall,
  inningsRuns,
  inningsWickets,
  legalBalls,
});
    const updatedDelivery = await prisma.delivery.update({
      where: { id: delivery.id },
      data: {
        commentary: aiCommentary,
      },
    });

    broadcastCommentary(
      matchId,
      delivery.seq,
      updatedDelivery.commentary ?? aiCommentary
    );

    console.log(
      `AI commentary generated for delivery ${delivery.seq}`
    );
  } catch (error) {
    console.error("AI commentary generation failed:", error);
  }
})();

      res.status(201).json({
        message: "Delivery generated successfully",
        scenario,
        delivery,
      });
    } catch (error) {
      console.error("Simulation error:", error);

      if (error instanceof Error) {
        if (error.message === "Match not found") {
          res.status(404).json({
            error: error.message,
          });
          return;
        }

        if (
          error.message ===
            "Deliveries can only be generated for live matches" ||
          error.message === "Match is already complete"
        ) {
          res.status(409).json({
            error: error.message,
          });
          return;
        }
      }

      res.status(500).json({
        error: "Unable to generate delivery",
      });
    }
  }
);

export default router;
