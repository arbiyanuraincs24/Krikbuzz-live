
import { prisma } from "./config/prisma.ts";

async function main() {
  const matchId = "rcb-ipl-2026-final";

  const match = await prisma.match.findUnique({
    where: { id: matchId },
  });

  if (!match) {
    throw new Error("RCB final match not found. Seed the match first.");
  }

  // First innings: Gujarat Titans
  await prisma.innings.upsert({
    where: {
      matchId_inningsNumber: {
        matchId,
        inningsNumber: 1,
      },
    },
    update: {
      battingTeam: "Gujarat Titans",
      runs: 155,
      wickets: 8,
      legalBalls: 120,
      runRate: 7.75,
    },
    create: {
      matchId,
      inningsNumber: 1,
      battingTeam: "Gujarat Titans",
      runs: 155,
      wickets: 8,
      legalBalls: 120,
      runRate: 7.75,
    },
  });

  // Second innings: Royal Challengers Bengaluru
  await prisma.innings.upsert({
    where: {
      matchId_inningsNumber: {
        matchId,
        inningsNumber: 2,
      },
    },
    update: {
      battingTeam: "Royal Challengers Bengaluru",
      runs: 161,
      wickets: 5,
      legalBalls: 108,
      runRate: 8.94,
    },
    create: {
      matchId,
      inningsNumber: 2,
      battingTeam: "Royal Challengers Bengaluru",
      runs: 161,
      wickets: 5,
      legalBalls: 108,
      runRate: 8.94,
    },
  });

  console.log("RCB final innings summaries saved!");

  const innings = await prisma.innings.findMany({
    where: { matchId },
    orderBy: { inningsNumber: "asc" },
  });

  console.table(innings);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
