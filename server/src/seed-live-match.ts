
import { prisma } from "./config/prisma.ts";

async function main() {
  const match = await prisma.match.upsert({
    where: {
      id: "krikbuzz-demo-live",
    },
    update: {
      title: "Krikbuzz Live Demo",
      teamA: "Krikbuzz XI",
      teamB: "Boundary XI",
      venue: "Krikbuzz Demo Arena",
      status: "LIVE",
      startTime: new Date(),
    },
    create: {
      id: "krikbuzz-demo-live",
      title: "Krikbuzz Live Demo",
      teamA: "Krikbuzz XI",
      teamB: "Boundary XI",
      venue: "Krikbuzz Demo Arena",
      status: "LIVE",
      startTime: new Date(),
    },
  });

  console.log("Live demo match created successfully!");
  console.log({
    id: match.id,
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
  });
}

main()
  .catch((error) => {
    console.error("Demo match creation failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
