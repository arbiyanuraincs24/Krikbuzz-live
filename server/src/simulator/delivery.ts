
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
    // 1. Verify the match.
    const match = await tx.match.findUnique({
      where: { id: matchId },
      select: { id: true, status: true },
    });

    if (!match) throw new Error("Match not found");

    if (match.status !== "LIVE") {
      throw new Error("Deliveries can only be generated for live matches");
    }

    // 2. Find the latest delivery.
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

    const previousInningsComplete =
      previousLegalBalls >= MAX_OVERS * 6 ||
      previousWickets >= MAX_WICKETS;

    if (innings === 1 && previousInningsComplete) {
      innings = 2;
      previousDeliveries = [];
      previousLegalBalls = 0;
      previousWickets = 0;
    } else if (innings === 2 && previousInningsComplete) {
      throw new Error("Match is already complete");
    }

    // 4. Calculate delivery position.
    const over = Math.floor(previousLegalBalls / 6);
    const ball = (previousLegalBalls % 6) + 1;

    // 5. Generate delivery.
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
    const isFour = runs === 4 && !isWicket;
    const isSix = runs === 6 && !isWicket;

    // 6. Generate commentary.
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
    } else if (isFour) {
      commentary = "FOUR! Excellent boundary shot.";
    } else if (isSix) {
      commentary = "SIX! The ball sails over the boundary.";
    } else {
      commentary = `${runs} run${runs === 1 ? "" : "s"} scored.`;
    }

    // 7. Save delivery.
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
        isFour,
        isSix,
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

    const legalBalls =
      previousLegalBalls + (isLegalBall ? 1 : 0);

    const wickets =
      previousWickets + (isWicket ? 1 : 0);

    const inningsComplete =
      legalBalls >= MAX_OVERS * 6 ||
      wickets >= MAX_WICKETS;

    // 9. Check second innings target.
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

    // 10. Check whether this over has finished.
    const overFinished =
      (isLegalBall && legalBalls > 0 && legalBalls % 6 === 0) ||
      inningsComplete ||
      targetReached;

    // 11. Score exact-over predictions.
    if (overFinished) {
      const actualDeliveries = await tx.delivery.findMany({
        where: {
          matchId,
          innings,
          over,
        },
        select: {
          totalRuns: true,
          isFour: true,
          isSix: true,
          isWicket: true,
        },
      });

      const actualRuns = actualDeliveries.reduce(
        (total, item) => total + item.totalRuns,
        0
      );

      const actualFours = actualDeliveries.filter(
        (item) => item.isFour
      ).length;

      const actualSixes = actualDeliveries.filter(
        (item) => item.isSix
      ).length;

      const actualWicket = actualDeliveries.some(
        (item) => item.isWicket
      );

      const predictions = await tx.prediction.findMany({
        where: {
          matchId,
          innings,
          over: over + 1,
        },
      });

      for (const prediction of predictions) {
        const runsDifference = Math.abs(
          prediction.predictedRuns - actualRuns
        );

        const runPoints =
          runsDifference === 0
            ? 10
            : runsDifference === 1
              ? 7
              : runsDifference === 2
                ? 4
                : 0;

        const fourPoints =
          prediction.predictedFours === actualFours ? 5 : 0;

        const sixPoints =
          prediction.predictedSixes === actualSixes ? 5 : 0;

        const wicketPoints =
          prediction.predictedWicket === actualWicket ? 5 : 0;

        const points =
          runPoints +
          fourPoints +
          sixPoints +
          wicketPoints;

        await tx.prediction.update({
          where: { id: prediction.id },
          data: { points },
        });
      }
    }

    return delivery;
  });
}
