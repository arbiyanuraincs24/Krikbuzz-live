
import { prisma } from "./config/prisma.ts";

async function main() {
  const match = await prisma.match.upsert({
    where: {
      id: "rcb-ipl-2026-final",
    },
    update: {
      title: "IPL 2026 Final",
      teamA: "Royal Challengers Bengaluru",
      teamB: "Gujarat Titans",
      venue: "Narendra Modi Stadium, Ahmedabad",
      status: "COMPLETED",
      startTime: new Date("2026-05-31T14:00:00.000Z"),
    },
    create: {
      id: "rcb-ipl-2026-final",
      title: "IPL 2026 Final",
      teamA: "Royal Challengers Bengaluru",
      teamB: "Gujarat Titans",
      venue: "Narendra Modi Stadium, Ahmedabad",
      status: "COMPLETED",
      startTime: new Date("2026-05-31T14:00:00.000Z"),
    },
  });

  console.log("RCB IPL 2026 Final created!");
  console.log(match);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
