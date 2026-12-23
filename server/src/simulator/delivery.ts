
import { prisma } from "../config/prisma.ts";

const RUN_OPTIONS = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6];

const MAX_OVERS = 20;
const MAX_WICKETS = 10;

export type DeliveryScenario =
  | "random"
  | "dot"
  | "single"
  | "four"
  | "six"
  | "wide"
  | "no-ball"
  | "wicket";

const randomItem = <T>(items: T[]): T =>
  items[Math.floor(Math.random() * items.length)];

export async function generateDelivery(
  matchId: string,
  scenario: DeliveryScenario = "random"
) {
  return prisma.$transaction(async (tx) => {
    // 1. Verify that the match exists and is live.
    const match = await tx.match.findUnique({
      where: { id: matchId },
      select: { id: true, status: true },
    });

    if (!match) {
      throw new Error("Match not found");
    }

    if (match.status !== "LIVE") {
      throw new Error("Deliveries can only be generated for live matches");
    }

    // 2. Find the most recent delivery.
    const lastDelivery = await tx.delivery.findFirst({
      where: { matchId },
      orderBy: { seq: "desc" },
    });

    const seq = (lastDelivery?.seq ?? 0) + 1;

    // 3. Determine the current innings.
    let innings = lastDelivery?.innings ?? 1;

    let previousDeliveries = await tx.delivery.findMany({
      where: { matchId, innings },
      select: {
        totalRuns: true,
        isWicket: true,
        isLegalBall: true,
      },
    });

    let previousLegalBalls = previousDeliveries.filter(
      (delivery) => delivery.isLegalBall
    ).length;

    let previousWickets = previousDeliveries.filter(
      (delivery) => delivery.isWicket
    ).length;

    let previousInningsComplete =
      previousLegalBalls >= MAX_OVERS * 6 ||
      previousWickets >= MAX_WICKETS;

    // Start the second innings when the first innings ends.
    if (innings === 1 && previousInningsComplete) {
      innings = 2;
      previousDeliveries = [];
      previousLegalBalls = 0;
      previousWickets = 0;
      previousInningsComplete = false;
    }

    if (innings === 2 && previousInningsComplete) {
      throw new Error("Match is already complete");
    }

    // 4. Calculate position using legal balls only.
    const over = Math.floor(previousLegalBalls / 6);
    const ball = (previousLegalBalls % 6) + 1;

    // 5. Generate the requested delivery.
    let runs = 0;
    let extras = 0;
    let isLegalBall = true;
    let isWicket = false;
    let wicketType: string | null = null;

    switch (scenario) {
      case "dot":
        runs = 0;
        break;

      case "single":
        runs = 1;
        break;

      case "four":
        runs = 4;
        break;

      case "six":
        runs = 6;
        break;

      case "wide":
        extras = 1;
        isLegalBall = false;
        break;

      case "no-ball":
        extras = 1;
        isLegalBall = false;
        break;

      case "wicket":
        isWicket = true;
        wicketType = "Bowled";
        break;

      case "random": {
        const deliveryRoll = Math.random();

        if (deliveryRoll < 0.05) {
          extras = 1;
          isLegalBall = false;
        } else if (deliveryRoll < 0.08) {
          extras = 1;
          runs = randomItem([0, 1, 2, 4, 6]);
          isLegalBall = false;
        } else {
          runs = randomItem(RUN_OPTIONS);

          if (Math.random() < 0.05) {
            isWicket = true;
            runs = 0;
            wicketType = randomItem(["Bowled", "Caught", "LBW"]);
          }
        }
        break;
      }
    }

    const totalRuns = runs + extras;

    // 6. Generate commentary from delivery data.
    let commentary = "";

    if (isWicket) {
      commentary = `WICKET! ${wicketType}! The batter is dismissed.`;
    } else if (!isLegalBall && scenario === "wide") {
      commentary = "WIDE! One extra run. The delivery does not count.";
    } else if (!isLegalBall && scenario === "no-ball") {
      commentary = "NO BALL! One extra run. The delivery does not count.";
    } else if (!isLegalBall && runs === 0) {
      commentary = "WIDE! One extra run. The delivery does not count.";
    } else if (!isLegalBall) {
      commentary = `NO BALL! ${totalRuns} runs scored. The delivery does not count.`;
    } else if (runs === 0) {
      commentary = "Dot ball! No runs scored.";
    } else if (runs === 4) {
      commentary = "FOUR! Excellent boundary shot.";
    } else if (runs === 6) {
      commentary = "SIX! The ball sails over the boundary.";
    } else {
      commentary = `${runs} run${runs === 1 ? "" : "s"} scored.`;
    }

    // 7. Save the delivery.
    const delivery = await tx.delivery.create({
      data: {
        matchId,
        seq,
        innings,
        over,
        ball,
        runs,
        extras,
        totalRuns,
        isWicket,
        wicketType,
        isLegalBall,
        commentary,
      },
    });

    // 8. Calculate innings totals.
    const inningsRuns =
      previousDeliveries.reduce(
        (total, item) => total + item.totalRuns,
        0
      ) + totalRuns;

    const legalBalls = previousLegalBalls + (isLegalBall ? 1 : 0);
    const wickets = previousWickets + (isWicket ? 1 : 0);

    const inningsComplete =
      legalBalls >= MAX_OVERS * 6 ||
      wickets >= MAX_WICKETS;

    // 9. Check whether the second innings has finished.
    let targetReached = false;

    if (innings === 2) {
      const firstInningsDeliveries = await tx.delivery.findMany({
        where: { matchId, innings: 1 },
        select: { totalRuns: true },
      });

      const target = firstInningsDeliveries.reduce(
        (total, item) => total + item.totalRuns,
        0
      );

      targetReached = inningsRuns > target;

      if (inningsComplete || targetReached) {
        await tx.match.update({
          where: { id: matchId },
          data: { status: "COMPLETED" },
        });
      }
    }

    // 10. Determine whether this over is finished.
    // Wides and no-balls do not complete an over.
    // An innings ending early also settles its final partial over.
    const overFinished =
      (isLegalBall && legalBalls > 0 && legalBalls % 6 === 0) ||
      inningsComplete ||
      targetReached;

    // 11. Automatically score predictions for the completed over.
    if (overFinished) {
      const overResult = await tx.delivery.aggregate({
        where: {
          matchId,
          innings,
          over,
        },
        _sum: {
          totalRuns: true,
        },
      });

      const actualRuns = overResult._sum.totalRuns ?? 0;

      const buckets = [
        "ZERO_TO_FIVE",
        "SIX_TO_TEN",
        "ELEVEN_PLUS",
      ] as const;

      const actualBucketIndex =
        actualRuns <= 5
          ? 0
          : actualRuns <= 10
            ? 1
            : 2;

      // Prediction over is one-based; delivery over is zero-based.
      const predictions = await tx.prediction.findMany({
        where: {
          matchId,
          innings,
          over: over + 1,
        },
      });

      // Score each user's prediction.
      for (const prediction of predictions) {
        const predictedBucketIndex = buckets.indexOf(
          prediction.bucket as (typeof buckets)[number]
        );

        const distance = Math.abs(
          predictedBucketIndex - actualBucketIndex
        );

        const points =
          distance === 0
            ? 10
            : distance === 1
              ? 3
              : 0;

        await tx.prediction.update({
          where: { id: prediction.id },
          data: { points },
        });
      }
    }

    return delivery;
  });
}
