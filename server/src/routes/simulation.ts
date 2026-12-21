
import express from "express";
import {
  authenticate,
  requireAdmin,
} from "../middleware/auth.ts";
import {
  generateDelivery,
  type DeliveryScenario,
} from "../simulator/delivery.ts";
import { broadcastBall } from "../websocket/hub.ts";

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

      broadcastBall(matchId, delivery);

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
